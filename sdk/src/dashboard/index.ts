import express from 'express';
import { timingSafeEqual, createHash } from 'node:crypto';
import type { Application, Request, RequestHandler, Response, NextFunction, Router } from 'express';
import type { LogEntry, LogFilter, LogType, StorageAdapter } from '../types';
import { dashboardHtml } from './template';

export type DashboardRole = 'admin' | 'viewer';

export interface DashboardUser {
  username: string;
  password: string;
  /**
   * admin  — full access, including captured request/response payloads.
   * viewer — sees traffic, stats and errors; payloads and headers are
   *          stripped from API responses server-side.
   * Default "admin".
   */
  role?: DashboardRole;
}

export interface DashboardOptions {
  /** Mount path. Default "/observability". */
  path?: string;
  /**
   * Dashboard user accounts, checked via the login page (`POST /api/login`)
   * or directly against the request's `Authorization` header — either
   * `Basic <base64(user:pass)>` or `Bearer <base64(user:pass)>` (the login
   * page's frontend uses Bearer; both are accepted for API clients/curl).
   * Each user carries a role that scopes what the API returns. Ingest
   * endpoints are exempt (they use ingestKey instead).
   */
  users?: DashboardUser[];
  /** Shorthand for a single admin user. Merged into `users`. */
  basicAuth?: { username: string; password: string };
  /**
   * Custom gate for dashboard/API requests — use this to reuse the host
   * app's own auth (session, JWT). Return false to reject with 401,
   * true to allow as admin, or a role string to allow with that role.
   * Checked when no configured user matches the request.
   * Anyone who can reach the dashboard can read captured request bodies —
   * always set users/basicAuth or auth in production.
   */
  auth?: (req: Request) => boolean | DashboardRole | Promise<boolean | DashboardRole>;
  /**
   * Arbitrary Express middleware (or an array of them) run before anything
   * else on the dashboard router — including `auth` and the ingest
   * endpoints. Use it for checks that aren't about identifying a user:
   * IP allowlisting, rate limiting, maintenance-mode gates, request logging,
   * etc. Call `next()` to continue or send a response yourself to block.
   * Runs in order, before the users/auth check below.
   */
  guard?: RequestHandler | RequestHandler[];
  /**
   * A single shared secret that logs a human in as admin from the dashboard's
   * login page — an "access key" alternative to creating a username/password
   * account. Compared with a constant-time check. Distinct from `ingestKey`,
   * which authenticates machine-to-machine log ingestion, not people.
   */
  adminKey?: string;
  /**
   * Shared secret for the ingest endpoints (POST /api/logs, /api/logs/batch)
   * used by RestAdapter in collector mode. Checked against the x-api-key header.
   */
  ingestKey?: string;
  /** Max ingest payload size. Default "1mb". */
  ingestLimit?: string;
  /**
   * Icon shown in the browser tab. Accepts a URL (e.g. "/static/favicon.ico",
   * an absolute URL) or a data URI. Defaults to a small built-in icon, so the
   * dashboard never triggers a favicon 404 even if you don't set this.
   */
  favicon?: string;
  /** Browser tab title. Default "Observability". */
  title?: string;
}

export function mountObservabilityDashboard(
  app: Application,
  adapter: StorageAdapter,
  options: DashboardOptions = {},
): Router {
  const basePath = options.path ?? '/observability';
  const router = express.Router();

  if (options.guard) {
    for (const mw of Array.isArray(options.guard) ? options.guard : [options.guard]) router.use(mw);
  }

  const users: DashboardUser[] = [
    ...(options.users ?? []),
    ...(options.basicAuth ? [{ ...options.basicAuth, role: 'admin' as const }] : []),
  ];
  const authConfigured = users.length > 0 || !!options.auth || !!options.adminKey;

  if (authConfigured) {
    const { auth } = options;
    router.use((req: Request, res: Response, next: NextFunction) => {
      // machine-to-machine ingest authenticates with ingestKey, not user auth
      if (req.method === 'POST' && req.path.startsWith('/api/logs')) return next();
      // the shell page and the login endpoint are reachable while logged out —
      // the frontend renders a login form itself instead of a browser popup
      if (req.method === 'GET' && req.path === '/') return next();
      if (req.method === 'POST' && req.path === '/api/login') return next();

      const matched = matchBasicUser(req, users);
      if (matched) {
        res.locals.observeUser = { username: matched.username, role: matched.role ?? 'admin' };
        return next();
      }
      if (matchAdminKey(req, options.adminKey)) {
        res.locals.observeUser = { username: null, role: 'admin' };
        return next();
      }
      const reject = () => res.status(401).json({ error: 'unauthorized' });
      if (!auth) return reject();
      Promise.resolve(auth(req))
        .then((ok) => {
          if (!ok) return reject();
          res.locals.observeUser = { role: ok === true ? 'admin' : ok };
          next();
        })
        .catch(reject);
    });
  }

  const roleOf = (res: Response): DashboardRole =>
    authConfigured ? (res.locals.observeUser?.role ?? 'viewer') : 'admin';

  router.get('/api/me', (_req: Request, res: Response) => {
    res.json({
      authConfigured,
      username: res.locals.observeUser?.username ?? null,
      role: roleOf(res),
    });
  });

  const loginBody = express.json({ limit: '1kb' });
  router.post('/api/login', loginBody, (req: Request, res: Response) => {
    if (!authConfigured) return res.status(400).json({ error: 'authentication is not configured' });
    const { username, password, key } = req.body ?? {};

    if (typeof key === 'string' && key) {
      if (!safeEqualOrFalse(key, options.adminKey)) return res.status(401).json({ error: 'invalid key' });
      const token = Buffer.from(`:${key}`).toString('base64');
      return res.json({ token, role: 'admin', username: null });
    }

    if (typeof username === 'string' && typeof password === 'string') {
      const matched = matchCredentials(username, password, users);
      if (!matched) return res.status(401).json({ error: 'invalid username or password' });
      const token = Buffer.from(`${username}:${password}`).toString('base64');
      return res.json({ token, role: matched.role ?? 'admin', username: matched.username });
    }

    res.status(400).json({ error: 'username/password or key required' });
  });

  router.get('/api/logs', async (req: Request, res: Response) => {
    try {
      const result = await query(adapter, parseFilter(req));
      res.json({ ...result, data: result.data.map((log) => sanitizeForRole(log, roleOf(res))) });
    } catch (err: any) {
      res.status(500).json({ error: err?.message });
    }
  });

  router.get('/api/stats', async (req: Request, res: Response) => {
    try {
      const filter = parseFilter(req);
      const from = filter.from ?? new Date(Date.now() - 24 * 60 * 60 * 1000);
      const result = await query(adapter, { ...filter, from, page: 1, pageSize: 1000 });
      res.json(computeStats(result.data, from));
    } catch (err: any) {
      res.status(500).json({ error: err?.message });
    }
  });

  router.get('/api/logs/:id', async (req: Request, res: Response) => {
    try {
      if (!adapter.getByRequestLogId) return res.status(501).json({ error: 'not supported by adapter' });
      const log = await adapter.getByRequestLogId(req.params.id!);
      res.json(log ? sanitizeForRole(log, roleOf(res)) : null);
    } catch (err: any) {
      res.status(500).json({ error: err?.message });
    }
  });

  // Ingest endpoints — the receiving side of RestAdapter (collector mode).
  const ingestGuard = (req: Request, res: Response, next: NextFunction) => {
    if (options.ingestKey && !safeEqual(String(req.headers['x-api-key'] ?? ''), options.ingestKey)) {
      return res.status(401).json({ error: 'invalid api key' });
    }
    next();
  };
  const ingestBody = express.json({ limit: options.ingestLimit ?? '1mb' });

  router.post('/api/logs', ingestGuard, ingestBody, async (req: Request, res: Response) => {
    try {
      await adapter.save(reviveDates(req.body));
      res.status(201).json({ ok: true });
    } catch (err: any) {
      res.status(500).json({ error: err?.message });
    }
  });

  router.post('/api/logs/batch', ingestGuard, ingestBody, async (req: Request, res: Response) => {
    try {
      const logs: LogEntry[] = Array.isArray(req.body) ? req.body.map(reviveDates) : [];
      if (adapter.saveMany) await adapter.saveMany(logs);
      else for (const log of logs) await adapter.save(log);
      res.status(201).json({ ok: true, count: logs.length });
    } catch (err: any) {
      res.status(500).json({ error: err?.message });
    }
  });

  router.get('/', (_req: Request, res: Response) => {
    res.type('html').send(dashboardHtml(basePath, { favicon: options.favicon, title: options.title }));
  });

  app.use(basePath, router);
  return router;
}

/** Constant-time comparison — hashing first equalizes lengths. */
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
}

/**
 * The login token is `base64(username:password)` regardless of scheme — accept it as
 * either `Authorization: Basic <token>` (browsers, curl, API clients) or
 * `Authorization: Bearer <token>` (the dashboard's own frontend, and any client that
 * treats the opaque login token as a bearer credential rather than a raw password).
 */
function decodeAuthHeader(req: Request): { username: string; password: string } | null {
  const header = req.headers.authorization;
  if (!header) return null;
  const scheme = header.startsWith('Basic ') ? 'Basic ' : header.startsWith('Bearer ') ? 'Bearer ' : null;
  if (!scheme) return null;
  const decoded = Buffer.from(header.slice(scheme.length), 'base64').toString('utf8');
  const sep = decoded.indexOf(':');
  return sep < 0 ? { username: '', password: decoded } : { username: decoded.slice(0, sep), password: decoded.slice(sep + 1) };
}

function matchBasicUser(req: Request, users: DashboardUser[]): DashboardUser | null {
  if (users.length === 0) return null;
  const creds = decodeAuthHeader(req);
  if (!creds) return null;
  return matchCredentials(creds.username, creds.password, users);
}

function matchCredentials(username: string, password: string, users: DashboardUser[]): DashboardUser | null {
  // check every user so timing doesn't reveal which usernames exist
  let matched: DashboardUser | null = null;
  for (const user of users) {
    const userOk = safeEqual(username, user.username);
    const passOk = safeEqual(password, user.password);
    if (userOk && passOk && !matched) matched = user;
  }
  return matched;
}

/** An empty username carries the shared admin key as the password. */
function matchAdminKey(req: Request, adminKey: string | undefined): boolean {
  if (!adminKey) return false;
  const creds = decodeAuthHeader(req);
  if (!creds) return false;
  return safeEqual(creds.password, adminKey);
}

function safeEqualOrFalse(a: string, b: string | undefined): boolean {
  return typeof b === 'string' && b.length > 0 && safeEqual(a, b);
}

const HIDDEN = { hidden: true, reason: 'requires admin role' };

/** Viewers see traffic and errors but never captured payloads or headers. */
function sanitizeForRole(log: LogEntry, role: DashboardRole): LogEntry {
  if (role === 'admin') return log;
  const clone = { ...log };
  if (clone.request) clone.request = HIDDEN;
  if (clone.response) clone.response = HIDDEN;
  return clone;
}

function parseFilter(req: Request): LogFilter {
  const q = req.query;
  const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
  const filter: LogFilter = {
    page: Math.max(1, Number(q.page) || 1),
    pageSize: Math.min(200, Math.max(1, Number(q.pageSize) || 20)),
  };
  const appName = str(q.appName);
  const type = str(q.type);
  const method = str(q.method);
  const search = str(q.search);
  const statusClass = Number(q.statusClass);
  const from = str(q.from);
  const to = str(q.to);
  if (appName) filter.appName = appName;
  if (type) filter.type = type as LogType;
  if (method) filter.method = method;
  if (search) filter.search = search;
  if (statusClass >= 2 && statusClass <= 5) filter.statusClass = statusClass;
  if (from && !isNaN(Date.parse(from))) filter.from = new Date(from);
  if (to && !isNaN(Date.parse(to))) filter.to = new Date(to);
  return filter;
}

function query(adapter: StorageAdapter, filter: LogFilter) {
  if (adapter.getFiltered) return adapter.getFiltered(filter);
  return adapter.getAll({ page: filter.page ?? 1, pageSize: filter.pageSize ?? 20 });
}

function reviveDates(log: LogEntry): LogEntry {
  if (log && typeof log.timestamp === 'string') {
    const t = new Date(log.timestamp);
    if (!isNaN(t.getTime())) log.timestamp = t;
  }
  return log;
}

function computeStats(events: LogEntry[], from: Date) {
  const requests = events.filter((e) => e.type === 'request');
  const errorCount = events.filter(
    (e) => e.status === 'error' || e.type === 'error' || (e.statusCode ?? 0) >= 500,
  ).length;

  const durations = requests
    .map((e) => e.duration)
    .filter((d): d is number => typeof d === 'number')
    .sort((a, b) => a - b);
  const p95 = durations.length ? durations[Math.min(durations.length - 1, Math.floor(durations.length * 0.95))] : null;

  const windowMs = Math.max(60000, Date.now() - from.getTime());
  const bucketCount = 30;
  const bucketMs = windowMs / bucketCount;
  const buckets = Array.from({ length: bucketCount }, (_, i) => ({
    t: new Date(from.getTime() + i * bucketMs).toISOString(),
    ok: 0,
    error: 0,
  }));
  for (const e of events) {
    if (!e.timestamp) continue;
    const ts = new Date(e.timestamp).getTime();
    const idx = Math.min(bucketCount - 1, Math.max(0, Math.floor((ts - from.getTime()) / bucketMs)));
    const isError = e.status === 'error' || e.type === 'error' || (e.statusCode ?? 0) >= 500;
    const bucket = buckets[idx]!;
    if (isError) bucket.error++;
    else if (e.type === 'request') bucket.ok++;
  }

  return {
    requestCount: requests.length,
    errorCount,
    errorRate: requests.length + errorCount > 0 ? errorCount / Math.max(requests.length, 1) : 0,
    requestsPerMinute: requests.length / (windowMs / 60000),
    p95,
    avgDuration: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
    buckets,
  };
}
