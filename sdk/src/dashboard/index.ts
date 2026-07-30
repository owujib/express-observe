import express from 'express';
import { timingSafeEqual, createHash } from 'node:crypto';
import type { Application, CookieOptions, Request, RequestHandler, Response, NextFunction, Router } from 'express';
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

export interface DashboardIdentity {
  role: DashboardRole;
  username?: string | null;
}

/**
 * The entire auth integration surface: one callback, called on every
 * dashboard/API request, deciding whether it's authenticated. There is no
 * login endpoint and no dashboard-issued token — identifying the caller
 * (DB lookup, JWT verification, session cookie, whatever) is entirely your
 * code's job. Return false to reject (401), true to allow as admin, a role
 * string to allow with that role, or an identity object to also carry a
 * username through to `res.locals.observeUser`.
 */
export interface DashboardAuthProvider {
  verify(req: Request): boolean | DashboardRole | DashboardIdentity | Promise<boolean | DashboardRole | DashboardIdentity>;
}

export interface DashboardCredentialTransport {
  /**
   * "cookie" (default) — the credential rides along automatically on the
   * browser's next request, including a full-page redirect straight to the
   * dashboard. "header" — the credential is only set on this response;
   * there's no browser mechanism to replay a custom header across a
   * redirect, so use this when your own frontend/API client reads the value
   * and attaches it manually on later requests instead of navigating.
   */
  transport?: 'cookie' | 'header';
  /**
   * Cookie or header name carrying whatever credential your own login route
   * issues — a JWT, a signed session id, an opaque id you look up
   * server-side, anything. The dashboard never inspects, signs, or verifies
   * it; that's entirely your `auth.verify`'s job. Default "x-observer-auth".
   */
  name?: string;
  /** Passed straight to `res.cookie()`. Only used when transport is "cookie". */
  cookieOptions?: CookieOptions;
}

/**
 * Wires your own login route up to the dashboard without the dashboard
 * owning any auth logic. Call the returned function once your own check has
 * already passed (password match, API key lookup, whatever) — it just
 * carries the credential *you* produced to later requests (cookie or
 * header) and optionally redirects to the dashboard. Read it back with
 * `readDashboardCredential` inside your own `auth.verify`.
 *
 *   const issueSession = createDashboardLogin({ redirectTo: '/observability' });
 *   app.post('/login', async (req, res) => {
 *     const user = await db.users.findByCredentials(req.body);
 *     if (!user) return res.status(401).end();
 *     issueSession(req, res, signMyOwnJwt(user)); // your signing, your call
 *   });
 */
export function createDashboardLogin(options: DashboardCredentialTransport & { redirectTo?: string } = {}) {
  const transport = options.transport ?? 'cookie';
  const name = options.name ?? 'x-observer-auth';

  return function issueDashboardSession(_req: Request, res: Response, credential: string): void {
    if (transport === 'cookie') {
      res.cookie(name, credential, { httpOnly: true, sameSite: 'lax', ...options.cookieOptions });
    } else {
      res.set(name, credential);
    }
    if (options.redirectTo) return void res.redirect(options.redirectTo);
    res.status(200).json({ ok: true });
  };
}

/** The read-side counterpart to `createDashboardLogin` — pulls the raw credential
 * back out of the cookie/header your login route set, for use inside `auth.verify`.
 * Returns it unverified; checking its signature/validity is still your job.
 */
export function readDashboardCredential(req: Request, options: DashboardCredentialTransport = {}): string | undefined {
  const transport = options.transport ?? 'cookie';
  const name = options.name ?? 'x-observer-auth';

  if (transport === 'header') {
    const value = req.headers[name.toLowerCase()];
    return Array.isArray(value) ? value[0] : value;
  }

  const existing = (req as { cookies?: Record<string, string> }).cookies?.[name];
  if (existing !== undefined) return existing;
  return parseCookie(req.headers.cookie, name);
}

function parseCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(eq + 1).trim());
    } catch {
      return part.slice(eq + 1).trim();
    }
  }
  return undefined;
}

export interface DashboardOptions {
  /** Mount path. Default "/observability". */
  path?: string;
  /**
   * Dashboard user accounts, checked directly against the request's
   * `Authorization: Basic <base64(user:pass)>` header on every request —
   * there is no login endpoint or token, so a browser hits this via its
   * native Basic Auth popup. Each user carries a role that scopes what the
   * API returns. Ingest endpoints are exempt (they use ingestKey instead).
   */
  users?: DashboardUser[];
  /** Shorthand for a single admin user. Merged into `users`. */
  basicAuth?: { username: string; password: string };
  /**
   * Custom auth — reuse the host app's own DB/session/JWT logic instead of
   * the built-in `users`/`adminKey` accounts: a function `(req) => boolean |
   * role` (or a `DashboardAuthProvider` object, same shape) called on every
   * request. Your code owns identifying the caller entirely — the dashboard
   * never issues or inspects a token. Checked when no configured
   * `users`/`adminKey` matches the request.
   * Anyone who can reach the dashboard can read captured request bodies —
   * always set users/basicAuth, adminKey, or auth in production.
   */
  auth?: ((req: Request) => boolean | DashboardRole | Promise<boolean | DashboardRole>) | DashboardAuthProvider;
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
   * Arbitrary Express middleware (or an array of them) run after auth has
   * resolved an identity — i.e. after `res.locals.observeUser` is set — so
   * it can make further decisions based on the resolved role/username
   * (e.g. restrict a viewer further, log who accessed what). Unlike `guard`,
   * which runs before auth and can't see who the caller is, this only runs
   * for requests that already passed `users`/`adminKey`/`auth`. Skipped for
   * the ingest endpoints (POST /api/logs, /api/logs/batch) and when no auth
   * is configured at all.
   */
  postAuthGuard?: RequestHandler | RequestHandler[];
  /**
   * A single shared secret that authenticates as admin, checked via
   * `Authorization: Basic <base64(:key)>` (empty username) — an "access key"
   * alternative to creating a username/password account. Compared with a
   * constant-time check. Distinct from `ingestKey`, which authenticates
   * machine-to-machine log ingestion, not people.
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

  const usesBuiltIn = users.length > 0 || !!options.adminKey;
  const providers: DashboardAuthProvider[] = [];
  if (usesBuiltIn) providers.push(createBuiltInProvider(users, options.adminKey));
  if (options.auth) providers.push(typeof options.auth === 'function' ? { verify: options.auth } : options.auth);

  if (authConfigured) {
    router.use((req: Request, res: Response, next: NextFunction) => {
      // machine-to-machine ingest authenticates with ingestKey, not user auth
      if (req.method === 'POST' && req.path.startsWith('/api/logs')) return next();

      const reject = () => {
        // prompts the browser's native Basic Auth popup when users/adminKey are in play
        if (usesBuiltIn) res.set('WWW-Authenticate', 'Basic realm="dashboard"');
        res.status(401).json({ error: 'unauthorized' });
      };

      (async () => {
        for (const provider of providers) {
          const identity = normalizeIdentity(await provider.verify(req));
          if (identity) return identity;
        }
        return null;
      })()
        .then((identity) => {
          if (!identity) return reject();
          res.locals.observeUser = identity;
          next();
        })
        .catch(reject);
    });

    if (options.postAuthGuard) {
      for (const mw of Array.isArray(options.postAuthGuard) ? options.postAuthGuard : [options.postAuthGuard]) {
        router.use((req: Request, res: Response, next: NextFunction) => {
          if (req.method === 'POST' && req.path.startsWith('/api/logs')) return next();
          mw(req, res, next);
        });
      }
    }
  }

  const roleOf = (res: Response): DashboardRole =>
    authConfigured ? (res.locals.observeUser?.role ?? 'viewer') : 'admin';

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

function normalizeIdentity(
  result: boolean | DashboardRole | DashboardIdentity,
): DashboardIdentity | null {
  if (!result) return null;
  if (result === true) return { role: 'admin', username: null };
  if (typeof result === 'string') return { role: result, username: null };
  return { username: null, ...result };
}

/**
 * The `users`/`adminKey` options, expressed as a `DashboardAuthProvider` like
 * any other — no special-cased internal logic, no login endpoint, no issued
 * token. Every request carries its own `Authorization: Basic
 * <base64(user:pass)>` (or `<base64(:key)>` for the admin key), checked fresh
 * each time — same as any curl/API client, and the same contract a custom
 * `auth` provider gets.
 */
function createBuiltInProvider(users: DashboardUser[], adminKey: string | undefined): DashboardAuthProvider {
  return {
    verify(req) {
      const header = req.headers.authorization;
      if (!header?.startsWith('Basic ')) return false;

      const decoded = Buffer.from(header.slice('Basic '.length), 'base64').toString('utf8');
      const sep = decoded.indexOf(':');
      const username = sep < 0 ? '' : decoded.slice(0, sep);
      const password = sep < 0 ? decoded : decoded.slice(sep + 1);

      const matched = matchCredentials(username, password, users);
      if (matched) return { role: matched.role ?? 'admin', username: matched.username };
      if (safeEqualOrFalse(password, adminKey)) return { role: 'admin', username: null };
      return false;
    },
  };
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
