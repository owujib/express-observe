# @owujib/express-observe

A database-agnostic observability SDK for Node.js HTTP frameworks (Express, NestJS, AdonisJS). It captures requests, errors, background jobs, and cron runs; stores them through a storage adapter you choose; and ships a self-hosted dashboard to browse them — no external APM service required.

- **Framework support**: Express (native), NestJS (middleware + exception filter + dashboard on the Express adapter), AdonisJS (native middleware).
- **Storage-agnostic**: bring your own database via a small adapter interface. Built-in adapters for MongoDB (Mongoose), Sequelize, TypeORM, Prisma, in-memory (dev/demo), and a REST collector for multi-service setups.
- **Zero required infra**: the `memory` adapter needs nothing; every other adapter reuses a DB connection/model your app already owns — the SDK never opens its own connection.
- **Built-in dashboard**: a single-file HTML dashboard mounted directly on your app, with HTTP Basic Auth, role-based payload visibility, and a JSON API.
- **Privacy by default**: sensitive headers (`authorization`, `cookie`, ...) and body fields (`password`, `token`, ...) are redacted before anything is stored.
- **Distributed tracing**: W3C `traceparent` propagation across services, so one request's trace stays joined end-to-end.

---

## Table of contents

- [Install](#install)
- [Quick start (Express)](#quick-start-express)
- [How it works](#how-it-works)
- [`ObservabilitySDK` options](#observabilitysdk-options)
- [`ObservabilitySDK` API](#observabilitysdk-api)
- [Storage adapters](#storage-adapters)
  - [MemoryAdapter](#memoryadapter)
  - [MongoAdapter](#mongoadapter)
  - [SequelizeAdapter](#sequelizeadapter)
  - [TypeORMAdapter](#typeormadapter)
  - [PrismaAdapter](#prismaadapter)
  - [RestAdapter (collector mode)](#restadapter-collector-mode)
  - [Writing a custom adapter](#writing-a-custom-adapter)
- [Framework integrations](#framework-integrations)
  - [Express](#express)
  - [NestJS](#nestjs)
  - [AdonisJS](#adonisjs)
- [Background jobs and cron](#background-jobs-and-cron)
  - [Manual events](#manual-events)
- [Distributed tracing across services](#distributed-tracing-across-services)
- [Dashboard](#dashboard)
  - [Authentication](#authentication)
  - [Bring your own login page](#bring-your-own-login-page)
  - [Guard](#guard)
  - [Roles](#roles)
  - [Ingest endpoints (collector mode)](#ingest-endpoints-collector-mode)
  - [REST API reference](#rest-api-reference)
- [Redaction and privacy](#redaction-and-privacy)
- [Sampling](#sampling)
- [Retention](#retention)
- [Graceful shutdown](#graceful-shutdown)
- [Log entry shape](#log-entry-shape)
- [TypeScript exports](#typescript-exports)

---

## Install

```bash
npm install @owujib/express-observe
```

The SDK core has no required runtime dependencies beyond Node itself. Everything else — `express`, `mongoose`, `sequelize`, `typeorm`, `@prisma/client`, `@nestjs/common`, `@adonisjs/core` — is an **optional peer dependency**: install only what you actually use.

```bash
# Express host
npm install express

# plus whichever storage backend you're using
npm install mongoose            # MongoAdapter
npm install sequelize           # SequelizeAdapter
npm install typeorm reflect-metadata   # TypeORMAdapter
npm install @prisma/client      # PrismaAdapter

# Or no DB at all — MemoryAdapter needs nothing extra.
```

---

## Quick start (Express)

The fastest way to see it work is the `MemoryAdapter` — no database required.

```typescript
import express from 'express';
import { ObservabilitySDK } from '@owujib/express-observe';
import { MemoryAdapter } from '@owujib/express-observe/dist/adapters/memory.adapter';
import { mountObservabilityDashboard } from '@owujib/express-observe/dist/dashboard';

const app = express();
app.use(express.json());

const adapter = new MemoryAdapter();

const sdk = new ObservabilitySDK({
  appName: 'my-app',
  adapter,
  ignoreRoutes: ['/health'],
  redactBodyFields: ['password', 'token'],
});

app.use(sdk.middleware());

mountObservabilityDashboard(app, adapter, {
  users: [{ username: 'admin', password: 'change-me', role: 'admin' }],
});

app.get('/', (req, res) => res.send('Hello World'));
app.get('/error', () => {
  throw new Error('Test Error');
});

app.use(sdk.errorHandler());
app.use((err: any, _req: any, res: any, _next: any) => res.status(500).json({ message: err?.message ?? 'Internal error' }));

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
  console.log('Dashboard on http://localhost:3000/observability');
});

process.on('SIGINT', async () => {
  await sdk.shutdown();
  process.exit(0);
});
```

Visit `http://localhost:3000/observability`, log in with `admin` / `change-me`, and hit `/` and `/error` a few times — you'll see both show up.

> Deep-import paths (`@owujib/express-observe/dist/...`) are the current way to reach adapters and the dashboard mounter, since the package doesn't declare subpath exports yet. `ObservabilitySDK` itself is available from the package root.

---

## How it works

1. **`sdk.middleware()`** wraps every request: it opens a trace (`traceId`/`spanId`), times the request, captures the request/response and masks/redacts sensitive data, then buffers a `request` event on `res.on('finish')`.
2. **`sdk.errorHandler()`** (Express only) additionally records a distinct `error` event when a request ends in a thrown error, alongside the `request` event the middleware already recorded for that same response.
3. Events are pushed into an in-memory `EventBuffer` and flushed to your **storage adapter** in batches on a timer (`flushIntervalMs`, default 2000ms) — not synchronously per request, so instrumentation overhead stays cheap.
4. The **dashboard** is a router you mount on your existing app (`mountObservabilityDashboard`). It reads straight from the same adapter, with its own auth layer.
5. `sdk.trackJob()` / `sdk.trackCron()` / `sdk.trackQuery()` let you instrument work outside the request/response cycle (queue consumers, scheduled tasks, DB calls) using the same event pipeline and tracing.

The SDK never opens a database connection itself — for every DB-backed adapter, **you** construct the client/model/connection in your app and hand it to the adapter constructor. This is what makes it framework- and DB-agnostic: it doesn't care how you connect, only that you give it something implementing `StorageAdapter`.

---

## `ObservabilitySDK` options

```typescript
new ObservabilitySDK({
  appName: 'my-app',            // required — tags every event
  adapter,                      // required — a StorageAdapter instance
  ignoreRoutes: ['/health'],    // path prefixes to skip; '/observability' is always skipped
  maskHeaders: ['x-my-secret'], // replaces default header mask list (see below)
  redactBodyFields: ['ssn', 'apiSecretKey'], // merged with the default field mask list, not a replacement
  maxBodyBytes: 8192,           // cap serialized request/response body size
  captureRequestBody: true,     // set false to skip request body capture entirely
  captureResponseBody: true,    // set false to skip response body capture entirely
  sampleRate: 1,                // 0..1 — fraction of *successful* requests kept; errors always kept
  flushIntervalMs: 2000,        // how often buffered events are written to the adapter
  maxBufferSize: 1000,          // oldest events are dropped once the buffer exceeds this
  retentionDays: 14,            // periodically deletes events older than N days (needs adapter.deleteOlderThan)
  slowRequestThresholdMs: 1000, // flag requests slower than this (attributes.slow = true)
  slowQueryThresholdMs: 200,    // flag sdk.trackQuery() calls slower than this
  onSlowRequest: (info) => console.warn('[slow request]', info),
  onSlowQuery: (info) => console.warn('[slow query]', info),
  onError: (err) => console.error('[observe]', err), // SDK's own internal failures — never throws into your app
});
```

| Option | Type | Default | Notes |
|---|---|---|---|
| `appName` | `string` | *(required)* | Tags every recorded event; lets one collector/dashboard distinguish multiple services. |
| `adapter` | `StorageAdapter` | *(required)* | Where events are persisted. See [Storage adapters](#storage-adapters). |
| `ignoreRoutes` | `string[]` | `[]` | Path prefixes (via `startsWith`) skipped by the middleware. `/observability` is always appended. |
| `maskHeaders` | `string[]` | `['authorization','cookie','set-cookie','x-api-key']` | Header names (case-insensitive) replaced with `[MASKED]` before storage. |
| `redactBodyFields` | `string[]` | `[]` (merged with `['password','newpassword','token','secret','creditcard']`) | Extra body/query field names (case-insensitive, matched at any nesting depth) replaced with `[REDACTED]`. Merged with the defaults — you don't need to repeat them to keep them redacted. |
| `maxBodyBytes` | `number` | `8192` | Bodies serialized larger than this are replaced with a `{ [TRUNCATED]: true, preview }` marker. |
| `captureRequestBody` | `boolean` | `true` | Disable to skip storing the request body entirely (still captures method/url/headers/query). |
| `captureResponseBody` | `boolean` | `true` | Disable to skip patching `res.send` entirely. |
| `sampleRate` | `number` | `1` | `0.1` keeps ~10% of successful (`<500`) requests; every 5xx request is always recorded regardless. |
| `flushIntervalMs` | `number` | `2000` | Buffer→adapter write interval. |
| `maxBufferSize` | `number` | `1000` | Backpressure valve: oldest buffered events are dropped past this, rather than growing unbounded if the adapter is slow/down. |
| `retentionDays` | `number` | *(off)* | Runs `adapter.deleteOlderThan()` on startup and every 6h. No-op if the adapter doesn't implement it. |
| `slowRequestThresholdMs` | `number` | *(off)* | Requests with `duration >= this` get `attributes.slow = true` and are passed to `onSlowRequest`. |
| `slowQueryThresholdMs` | `number` | *(off)* | `sdk.trackQuery()` calls with `duration >= this` get `attributes.slow = true` and are passed to `onSlowQuery`. |
| `onSlowRequest` | `(info) => void` | *(none)* | Called synchronously for each request flagged by `slowRequestThresholdMs`. `info: { name, method, url, duration, statusCode }`. |
| `onSlowQuery` | `(info) => void` | *(none)* | Called synchronously for each `trackQuery` call flagged by `slowQueryThresholdMs`. `info: { name, duration, status }`. |
| `onError` | `(err: unknown) => void` | no-op | Called when the SDK's own instrumentation throws (e.g. a broken adapter). The SDK never lets its own errors propagate into your app. |

---

## `ObservabilitySDK` API

| Method | Description |
|---|---|
| `sdk.middleware()` | Express middleware — call `app.use(sdk.middleware())` early, before your routes. |
| `sdk.errorHandler()` | Express 4-arg error middleware — mount **after** your routes, records a distinct `error` event and calls `next(err)` (your own error responder still needs to run after it). |
| `sdk.record(event: LogEntry)` | Record any raw event. `traceId`/`appName`/`timestamp` are auto-filled from the active trace when omitted. Never throws. |
| `sdk.captureError(err, attributes?)` | Record an exception outside the Express error pipeline (event listeners, queue consumers, startup code). |
| `sdk.trackJob(name, fn, attributes?)` | Runs `fn` inside its own trace/span, recording a `job` event with duration and success/failure. Rethrows on failure after recording. |
| `sdk.trackCron(schedule, name, fn)` | Returns a wrapped function that records a `schedule` event each run; pass the result to `node-cron`, `setInterval`, BullMQ, etc. |
| `sdk.trackQuery(name, fn, attributes?)` | Runs `fn` (a DB call) inside its own trace/span, recording a `query` event with duration and success/failure. Flagged as slow per `slowQueryThresholdMs`. Rethrows on failure after recording. |
| `sdk.traceHeaders()` | `{ traceparent: '00-<traceId>-<spanId>-01' }` (or `{}` outside a trace) — attach to outbound HTTP calls so the receiving service joins the same trace. |
| `sdk.flush()` | Force-write buffered events immediately (`Promise<void>`). |
| `sdk.shutdown()` | Flush + stop timers. Call this on `SIGINT`/`SIGTERM` before the process exits, or buffered events since the last flush are lost. |
| `sdk.isIgnoredRoute(path)` | `true` if `path` matches `ignoreRoutes` (used internally; useful when writing a custom framework integration). |
| `sdk.recordHttpEvent(evt)` | Lower-level than `middleware()` — records a completed HTTP request applying the same redaction/masking/sampling rules, given a normalized `{ traceId, spanId, method, url, statusCode, duration, ip?, headers?, query?, body?, responseBody? }`. This is what the NestJS/AdonisJS integrations call when they can't reuse the Express middleware directly. |

---

## Storage adapters

Every adapter takes an **already-constructed** DB client/model — the host app owns connections and models, the SDK just reads/writes through them.

### MemoryAdapter

Zero dependencies. Events live in a capped in-memory array and are lost on restart. Good for local dev, demos, and tests.

```typescript
import { MemoryAdapter } from '@owujib/express-observe/dist/adapters/memory.adapter';

const adapter = new MemoryAdapter({ maxEntries: 5000 }); // default 5000
```

### MongoAdapter

Wraps a Mongoose model you define and connect yourself.

```typescript
import mongoose, { Schema } from 'mongoose';
import { MongoAdapter } from '@owujib/express-observe/dist/adapters/mongo.adapter';

await mongoose.connect('mongodb://root:rootpassword@localhost:27017/admin');

const LogSchema = new Schema({}, { strict: false, timestamps: false });
const Log = mongoose.model('Log', LogSchema);

const adapter = new MongoAdapter(Log);
```

### SequelizeAdapter

Wraps a Sequelize model (define columns matching `LogEntry`, or a loose JSON/TEXT-backed schema).

```typescript
import { Sequelize, DataTypes } from 'sequelize';
import { SequelizeAdapter } from '@owujib/express-observe/dist/adapters/sequelize.adapter';

const sequelize = new Sequelize('mysql://app_user:app_password@localhost:3306/app_db');

const LogModel = sequelize.define('Log', {
  traceId: DataTypes.STRING,
  appName: DataTypes.STRING,
  type: DataTypes.STRING,
  name: DataTypes.STRING,
  status: DataTypes.STRING,
  method: DataTypes.STRING,
  url: DataTypes.STRING,
  statusCode: DataTypes.INTEGER,
  duration: DataTypes.INTEGER,
  timestamp: DataTypes.DATE,
  request: DataTypes.JSON,
  response: DataTypes.JSON,
  message: DataTypes.TEXT,
  stack: DataTypes.TEXT,
  attributes: DataTypes.JSON,
});

await sequelize.sync();

const adapter = new SequelizeAdapter(LogModel);
```

### TypeORMAdapter

Wraps a TypeORM repository for an entity you define.

```typescript
import { DataSource } from 'typeorm';
import { LogEntity } from './entities/LogEntity'; // your @Entity() class matching LogEntry
import { TypeORMAdapter } from '@owujib/express-observe/dist/adapters/typeorm.adapter';

const dataSource = new DataSource({ type: 'postgres', url: '...', entities: [LogEntity] });
await dataSource.initialize();

const adapter = new TypeORMAdapter(dataSource.getRepository(LogEntity));
```

### PrismaAdapter

Wraps a `PrismaClient` that has a `Log` model in `schema.prisma` (any shape covering `LogEntry`'s fields, JSON columns for `request`/`response`/`attributes`).

```typescript
import { PrismaClient } from '@prisma/client';
import { PrismaAdapter } from '@owujib/express-observe/dist/adapters/prisma.adapter';

const prisma = new PrismaClient();
await prisma.$connect();

const adapter = new PrismaAdapter(prisma);
```

### RestAdapter (collector mode)

Ships events over HTTP to a central collector instead of writing to a local DB — useful when several services should feed one shared dashboard. The collector is any Express app running this SDK with a real DB adapter and `mountObservabilityDashboard` (its `POST /api/logs` / `/api/logs/batch` endpoints receive the events).

```typescript
import { RestAdapter } from '@owujib/express-observe/dist/adapters/rest.adapter';

const adapter = new RestAdapter('http://collector.internal:6000/observability', {
  apiKey: process.env.OBSERVE_INGEST_KEY, // matches ingestKey on the collector's dashboard mount
  maxRetries: 2,        // default 2
  retryBackoffMs: 250,  // default 250, doubled per retry
});
```

On the collector side:

```typescript
mountObservabilityDashboard(app, collectorAdapter, {
  ingestKey: process.env.OBSERVE_INGEST_KEY,
});
```

### Writing a custom adapter

Implement `StorageAdapter` (or extend `BaseAdapter`, which supplies sane fallbacks for the optional methods):

```typescript
import { BaseAdapter } from '@owujib/express-observe';
import type { LogEntry, LogFilter, PaginatedResult, PaginationOptions } from '@owujib/express-observe';

export class MyAdapter extends BaseAdapter {
  async save(log: LogEntry): Promise<void> { /* ... */ }

  // Optional — override for a native bulk insert; BaseAdapter falls back to looping save().
  override async saveMany(logs: LogEntry[]): Promise<void> { /* ... */ }

  // Required for the dashboard to list events.
  override async getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>> { /* ... */ }

  // Optional — dashboard filtering (appName/type/method/statusClass/search/from/to).
  // BaseAdapter falls back to getAll() when no filter fields beyond pagination are set.
  override async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> { /* ... */ }

  // Optional — powers the log detail view.
  override async getByRequestLogId(id: string | number): Promise<LogEntry | null> { /* ... */ }

  // Optional — enables `retentionDays`.
  override async deleteOlderThan(cutoff: Date): Promise<void> { /* ... */ }
}
```

---

## Framework integrations

### Express

Native support — `sdk.middleware()` and `sdk.errorHandler()` are plain Express middleware.

```typescript
app.use(sdk.middleware());     // before routes
// ...routes...
app.use(sdk.errorHandler());   // after routes, before your own error responder
app.use((err, _req, res, _next) => res.status(500).json({ message: err?.message ?? 'Internal error' }));
```

### NestJS

Import from `@owujib/express-observe/dist/frameworks/nestjs`. Works with Nest's default (Express-based) HTTP adapter.

```typescript
import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ObservabilityMiddleware, ObservabilityExceptionFilter } from '@owujib/express-observe/dist/frameworks/nestjs';
import { sdk } from './observability'; // your ObservabilitySDK instance

@Module({
  providers: [{ provide: APP_FILTER, useValue: new ObservabilityExceptionFilter(sdk) }],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(new ObservabilityMiddleware(sdk)).forRoutes('*');
  }
}
```

- **`ObservabilityMiddleware`** delegates straight to `sdk.middleware()` — Nest hands middleware plain Express req/res objects when running on the Express platform.
- **`ObservabilityExceptionFilter`** exists because Nest's router resolves and sends the response *before* an exception would ever reach Express's error-handling middleware — `sdk.errorHandler()` alone never sees it. Register it as a **global** filter; it records the error via `sdk.captureError()`, then reproduces Nest's default JSON error response (using `HttpException.getStatus()`/`getResponse()` when the exception is an `HttpException`, else `500`), so it's safe to use as the app's only filter.

> If you run Nest on the **Fastify** adapter instead of Express, `sdk.middleware()` won't work directly (different req/res shape) — use `sdk.recordHttpEvent()` in a Fastify hook instead, following the same pattern as the AdonisJS integration below.

To serve the dashboard, use `mountObservabilityDashboard` from the same module instead of the one in `dashboard` — it reaches into Nest for the underlying Express instance (only works on the Express adapter) and otherwise takes the same `adapter`/`DashboardOptions` as the plain Express setup:

```typescript
import { NestFactory } from '@nestjs/core';
import { mountObservabilityDashboard } from '@owujib/express-observe/dist/frameworks/nestjs';
import { sdk, adapter } from './observability';
import { AppModule } from './app.module';

const app = await NestFactory.create(AppModule);
mountObservabilityDashboard(app, adapter, { basicAuth: { username: 'admin', password: process.env.DASH_PASSWORD! } });
await app.listen(3000);
```

### AdonisJS

Import from `@owujib/express-observe/dist/frameworks/adonisjs`. AdonisJS doesn't expose Express-shaped req/res, so this is a purpose-built middleware rather than a wrapper.

`app/middleware/observability_middleware.ts`:

```typescript
import { createObservabilityMiddleware } from '@owujib/express-observe/dist/frameworks/adonisjs';
import { sdk } from '#services/observability'; // your ObservabilitySDK instance

export default class ObservabilityMiddleware {
  handle = createObservabilityMiddleware(sdk);
}
```

`start/kernel.ts`:

```typescript
import router from '@adonisjs/core/services/router';

router.use([() => import('#middleware/observability_middleware')]);
```

It records the same `request` event shape as the Express middleware — trace propagation, `x-trace-id` response header, redaction — via `sdk.recordHttpEvent()`, and additionally calls `sdk.captureError()` before rethrowing when a downstream handler throws.

---

## Background jobs and cron

```typescript
// One-off background work inside a request's trace, or standalone
app.get('/report', async (_req, res) => {
  const rows = await sdk.trackJob('build-report', async () => {
    return db.report.generate();
  });
  res.json({ rows });
});

// Scheduled tasks — wrap once, pass the wrapped function to your scheduler
const cleanup = sdk.trackCron('*/1 * * * *', 'demo-cleanup', async () => {
  await db.sessions.deleteExpired();
});
setInterval(() => void cleanup().catch(() => {}), 60_000);

// node-cron
import cron from 'node-cron';
cron.schedule('0 * * * *', () => sdk.trackCron('0 * * * *', 'hourly-sync', syncData)());
```

## Slow requests and slow queries

Requests are flagged automatically once `slowRequestThresholdMs` is set — no code changes needed beyond `sdk.middleware()`. DB queries need to be wrapped individually with `sdk.trackQuery()`, since the SDK has no visibility into your ORM/driver calls otherwise:

```typescript
const sdk = new ObservabilitySDK({
  appName: 'my-app',
  adapter,
  slowRequestThresholdMs: 1000, // requests >= 1s
  slowQueryThresholdMs: 200,    // queries >= 200ms
  onSlowRequest: (info) => console.warn('[slow request]', info),
  onSlowQuery: (info) => console.warn('[slow query]', info),
});

app.get('/users/:id', async (req, res) => {
  const user = await sdk.trackQuery('User.findById', () => db.user.findById(req.params.id));
  res.json(user);
});
```

Both slow requests and slow queries are also persisted with `attributes.slow: true` on their `request`/`query` events, so you can find them later in storage even without wiring up `onSlowRequest`/`onSlowQuery`.

Both are recorded as `job`/`schedule` events with `duration` and `status`; failures are recorded (with `message`/`stack`) and then rethrown so your own error handling still runs.

### Manual events

For anything the built-in helpers don't cover:

```typescript
sdk.record({ type: 'metric', name: 'queue.depth', attributes: { depth: 42 } });
sdk.captureError(err, { source: 'kafka-consumer' });
```

---

## Distributed tracing across services

Every request gets a `traceId` (per logical request chain) and `spanId` (per event). When Service A calls Service B, attach `sdk.traceHeaders()` to the outbound call so Service B's `sdk.middleware()` picks up the same `traceId` via the `traceparent` header (W3C format: `00-<traceId>-<spanId>-01`) instead of minting a new one:

```typescript
const res = await fetch('http://service-b/internal/endpoint', {
  headers: { ...sdk.traceHeaders() },
});
```

Every event recorded across both services during that request now shares one `traceId`, so the dashboard/API can reconstruct the full call chain by filtering on it.

---

## Dashboard

```typescript
mountObservabilityDashboard(app, adapter, {
  path: '/observability',              // default
  users: [
    { username: 'admin', password: 'change-me', role: 'admin' },
    { username: 'observer', password: 'observe-me', role: 'viewer' },
  ],
  adminKey: process.env.OBSERVE_ADMIN_KEY,   // optional — lets someone sign in with just a shared key
  ingestKey: process.env.OBSERVE_INGEST_KEY, // required if any service uses RestAdapter against this app
  favicon: 'https://myapp.com/favicon.ico',  // or a data URI — defaults to a built-in icon, so the tab never 404s
  title: 'My App — Observability',           // browser tab title, default "Observability"
});
```

This mounts an Express router at `path` (default `/observability`) serving a single-page HTML dashboard plus its JSON API, backed directly by `adapter`. It ships a small built-in favicon by default, so you never see a `/favicon.ico` 404 in the console even if you don't set one — pass your own via `favicon` (a URL or data URI) to brand it.

### Authentication

There is no dashboard-owned login endpoint and no dashboard-issued token. Every request is authenticated fresh, on its own — the dashboard's job stops at "is this request allowed in," never "how did it get here."

- **`users`** — accounts checked directly against `Authorization: Basic <base64(user:pass)>` on every request. Visiting the dashboard in a browser triggers its native Basic Auth popup automatically; curl/API clients use `-u user:pass`. Passwords are compared with a constant-time check.
- **`basicAuth`** — shorthand for a single admin user, merged into `users`.
- **`adminKey`** — a single shared secret, checked via `Authorization: Basic <base64(:key)>` (empty username) — an "access key" alternative to a per-person account, handy for one-off/shared access.
- **`auth`** — reuse your host app's own DB/session/JWT logic instead of `users`/`adminKey`. Either a plain function `(req) => boolean | role`, or a full `DashboardAuthProvider` object (`{ verify(req) }`) — same shape, just spelled out. Return `false` to reject (401), `true` to allow as `admin`, or a role string (`'admin' | 'viewer'`) to allow with that role. Checked when no configured `users` entry or `adminKey` matches the request. Your code identifies the caller however it wants — the dashboard never inspects, generates, or verifies a token itself.
- If none of `users`, `basicAuth`, `adminKey`, nor `auth` is set, **the dashboard is unauthenticated** — anyone who can reach it can read captured request/response bodies. Always configure one of these in production.

```typescript
mountObservabilityDashboard(app, adapter, {
  users: [{ username: 'admin', password: 'change-me', role: 'admin' }],
  // or plug into your own session/JWT instead:
  // auth: (req) => (req.session?.user?.isAdmin ? 'admin' : 'viewer'),
});
```

### Bring your own login page

The dashboard doesn't render a login form and never will — that keeps it out of the business of storing or verifying credentials. If you want a browser-friendly sign-in flow anyway (rather than the native Basic Auth popup), two small helpers wire your own login route up to the dashboard's `auth` option without the dashboard owning any of the credential logic:

```typescript
import { createDashboardLogin, readDashboardCredential } from '@owujib/express-observe/dist/dashboard';

// call this from your own route once your own check has already passed
const issueDashboardSession = createDashboardLogin({ redirectTo: '/observability' });

app.post('/dashboard-login', express.json(), async (req, res) => {
  const user = await db.users.findByCredentials(req.body.username, req.body.password);
  if (!user) return res.status(401).json({ error: 'invalid credentials' });
  issueDashboardSession(req, res, signMyOwnSessionToken(user)); // your signing, your call
});

mountObservabilityDashboard(app, adapter, {
  auth: (req) => {
    const credential = readDashboardCredential(req);
    const session = credential && verifyMySessionToken(credential); // your verification, your call
    return session ? session.role : false;
  },
});
```

- **`createDashboardLogin(options)`** sets a cookie (default) or a header carrying whatever string you pass it, then optionally redirects (`redirectTo`) straight to the dashboard. It does zero signing — pass it something you can verify later (a signed JWT, an opaque id you look up server-side, etc.).
- **`readDashboardCredential(req, options)`** is the read side — pulls the raw value back out of the cookie/header, unverified. Checking it (signature, expiry, DB lookup) is still entirely your job.
- `transport: 'header'` instead of the default `'cookie'` if your frontend attaches it manually (e.g. an SPA storing it and setting `Authorization` on `fetch` calls) rather than navigating — a header can't survive a browser redirect the way a cookie does, so pair `redirectTo` only with the cookie transport.

### Guard

`guard` runs plain Express middleware (or an array of them) **before everything else** on the dashboard router — before `auth`, and before the ingest endpoints. Use it for checks that aren't about identifying a user: IP allowlisting, rate limiting, a maintenance-mode flag, custom logging, etc. It's independent of and stacks with `auth`/`users` — a request has to pass the guard *and then* authenticate.

```typescript
mountObservabilityDashboard(app, adapter, {
  guard: (req, res, next) => {
    const allowed = ['10.0.0.0/8', '127.0.0.1'];
    if (!isAllowedIp(req.ip, allowed)) return res.status(403).json({ error: 'forbidden' });
    next();
  },
  users: [{ username: 'admin', password: 'change-me', role: 'admin' }],
});

// or an array, run in order:
mountObservabilityDashboard(app, adapter, {
  guard: [ipAllowlist, rateLimiter],
  auth: (req) => (req.session?.user?.isAdmin ? 'admin' : false),
});
```

Each middleware must call `next()` to continue the chain, or send a response itself to block the request (same contract as any Express middleware).

`postAuthGuard` is the counterpart that runs *after* auth resolves an identity (`res.locals.observeUser` is set), so it can act on the resolved role/username — extra restrictions per role, access logging, etc. Skipped for the ingest endpoints and when no auth is configured.

```typescript
mountObservabilityDashboard(app, adapter, {
  users: [{ username: 'admin', password: 'change-me', role: 'admin' }],
  postAuthGuard: (req, res, next) => {
    console.log(`[dashboard] ${req.method} ${req.path} by`, res.locals.observeUser);
    next();
  },
});
```

### Roles

- **`admin`** — full access, including captured request/response payloads and headers.
- **`viewer`** — sees traffic, stats, and errors, but request/response bodies and headers are stripped server-side (`{ hidden: true, reason: 'requires admin role' }`) before the API response is sent — viewers never receive the raw payloads over the wire.

### Ingest endpoints (collector mode)

`POST /api/logs` and `POST /api/logs/batch` are the receiving side of `RestAdapter`. They authenticate via the `x-api-key` header (checked against `ingestKey`, constant-time), independent of the `users`/`auth` config used by the rest of the dashboard.

### REST API reference

All under the dashboard's mount `path` (default `/observability`):

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/logs` | Paginated, filtered event list. Query params: `page`, `pageSize` (max 200), `appName`, `type`, `method`, `statusClass` (2–5), `search`, `from`, `to` (ISO dates). Requires auth. |
| `GET` | `/api/logs/:id` | Single event by id (404/`null` if not found; 501 if the adapter doesn't implement `getByRequestLogId`). Requires auth. |
| `GET` | `/api/stats` | Aggregate stats for a window (default last 24h): request count, error count/rate, requests/min, p95 duration, avg duration, and a 30-bucket ok/error time series. Accepts the same filter query params as `/api/logs`. Requires auth. |
| `POST` | `/api/logs` | Ingest a single event (collector mode; `x-api-key` required if `ingestKey` set). Exempt from `users`/`adminKey`/`auth`. |
| `POST` | `/api/logs/batch` | Ingest an array of events (collector mode). Exempt from `users`/`adminKey`/`auth`. |
| `GET` | `/` | The HTML dashboard shell itself. Requires auth like any other route — there's no unauthenticated login page to reach first. |

There is no `/api/login` or `/api/me` — see [Authentication](#authentication) and [Bring your own login page](#bring-your-own-login-page).

---

## Redaction and privacy

- **Header masking** (`maskHeaders`): matched header values are replaced with `'[MASKED]'` before storage. Defaults: `authorization`, `cookie`, `set-cookie`, `x-api-key`. Note: unlike `redactBodyFields`, passing `maskHeaders` **replaces** the default list rather than merging with it — include the defaults yourself if you want to keep them alongside your own.
- **Field redaction** (`redactBodyFields`): matched keys (case-insensitive) anywhere in the request body/query — including nested objects and arrays, up to 8 levels deep — are replaced with `'[REDACTED]'`. Defaults (`password`, `newpassword`, `token`, `secret`, `creditcard`) are always active and merged with whatever you pass — so `redactBodyFields: ['ssn']` redacts `ssn` *in addition to* the defaults, not instead of them.
- **Body capping** (`maxBodyBytes`): bodies serializing larger than this become `{ '[TRUNCATED]': true, preview: '<first N bytes>' }` rather than being dropped or stored in full.
- Redaction runs before anything reaches your storage adapter or the wire (for `RestAdapter`), so raw secrets never leave process memory.

---

## Sampling

`sampleRate` (0–1) probabilistically drops **successful** (`< 500`) request events before they're recorded — useful for high-traffic endpoints where you don't need every 200 logged. Every request with a `>= 500` status code is always recorded regardless of `sampleRate`, and error events from `errorHandler()`/`captureError()` are never sampled.

---

## Retention

Set `retentionDays` to periodically delete old events. Runs once at startup and every 6 hours thereafter, calling `adapter.deleteOlderThan(cutoff)`. No-ops (with a log via `onError` only on failure) if the adapter doesn't implement `deleteOlderThan`.

---

## Graceful shutdown

Events are buffered and flushed on a timer (`flushIntervalMs`), not written synchronously per request. Always flush on shutdown so the last batch isn't lost:

```typescript
process.on('SIGINT', async () => {
  await sdk.shutdown(); // flushes the buffer, stops the retention timer
  server.close(() => process.exit(0));
});
```

---

## Log entry shape

```typescript
interface LogEntry {
  id?: string | number;
  traceId?: string;      // correlates every event across one request/job, across services
  parentId?: string;     // the event this one happened inside of (e.g. a query inside a request)
  appName?: string;
  type?: 'request' | 'error' | 'query' | 'job' | 'schedule' | 'log' | 'metric';
  name?: string;          // "GET /users/:id", "send-welcome-email", "hourly-cleanup"
  status?: 'ok' | 'error';
  method?: string;
  url?: string;
  statusCode?: number;
  duration?: number;      // ms
  timestamp?: Date;
  request?: any;          // { ip, headers, query, body } — masked/redacted
  response?: any;         // { body } — redacted, capped
  message?: string;       // error message
  stack?: string;         // error stack
  attributes?: Record<string, unknown>; // type-specific payload (spanId, cron schedule, ...)
}
```

---

## TypeScript exports

From the package root (`@owujib/express-observe`):

```typescript
import {
  ObservabilitySDK,
  BaseAdapter,
  getCurrentTrace,
  runWithTrace,
  formatTraceparent,
  parseTraceparent,
} from '@owujib/express-observe';

import type {
  ObservabilitySDKOptions,
  StorageAdapter,
  LogEntry,
  LogType,
  LogStatus,
  LogFilter,
  PaginationOptions,
  PaginatedResult,
} from '@owujib/express-observe';
```

Everything else (adapters, dashboard mounter, framework integrations) is reached via deep import from `dist/`:

```typescript
import { MemoryAdapter } from '@owujib/express-observe/dist/adapters/memory.adapter';
import { MongoAdapter } from '@owujib/express-observe/dist/adapters/mongo.adapter';
import { SequelizeAdapter } from '@owujib/express-observe/dist/adapters/sequelize.adapter';
import { TypeORMAdapter } from '@owujib/express-observe/dist/adapters/typeorm.adapter';
import { PrismaAdapter } from '@owujib/express-observe/dist/adapters/prisma.adapter';
import { RestAdapter } from '@owujib/express-observe/dist/adapters/rest.adapter';
import {
  mountObservabilityDashboard,
  createDashboardLogin,
  readDashboardCredential,
} from '@owujib/express-observe/dist/dashboard';
import type {
  DashboardOptions,
  DashboardUser,
  DashboardRole,
  DashboardIdentity,
  DashboardAuthProvider,
  DashboardCredentialTransport,
} from '@owujib/express-observe/dist/dashboard';
import { ObservabilityMiddleware, ObservabilityExceptionFilter, mountObservabilityDashboard as mountNestObservabilityDashboard } from '@owujib/express-observe/dist/frameworks/nestjs';
import { createObservabilityMiddleware } from '@owujib/express-observe/dist/frameworks/adonisjs';
```
