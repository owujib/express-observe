import type { Request, Response, NextFunction } from 'express';
import type { StorageAdapter, LogEntry, LogType } from './types';
import { EventBuffer } from './buffer';
import { getCurrentTrace, newSpanId, newTraceId, parseTraceparent, runWithTrace, formatTraceparent } from './context';
import { redactFields, capBody } from './redact';

const DEFAULT_REDACT_FIELDS = ['password', 'newpassword', 'token', 'secret', 'creditcard'];

export interface ObservabilitySDKOptions {
  appName: string;
  adapter: StorageAdapter;
  /** Path prefixes to skip (matched with startsWith). The dashboard is always skipped. */
  ignoreRoutes?: string[];
  /** Header names to mask. Defaults to authorization/cookie/set-cookie/x-api-key. */
  maskHeaders?: string[];
  /**
   * Extra body/query field names to redact everywhere, merged with the
   * defaults (password, newpassword, token, secret, creditcard) — you don't
   * need to repeat those to keep them. Matched case-insensitively at any
   * nesting depth (objects and arrays).
   */
  redactBodyFields?: string[];
  /** Max serialized bytes kept per captured body. Default 8192. */
  maxBodyBytes?: number;
  /** Capture request bodies. Default true. */
  captureRequestBody?: boolean;
  /** Capture response bodies. Default true. */
  captureResponseBody?: boolean;
  /** Fraction of successful requests to keep (0..1). Errors are always kept. Default 1. */
  sampleRate?: number;
  /** How often the buffer writes to storage. Default 2000ms. */
  flushIntervalMs?: number;
  /** Max events held in memory before oldest are dropped. Default 1000. */
  maxBufferSize?: number;
  /** Delete events older than this many days (requires adapter.deleteOlderThan). */
  retentionDays?: number;
  /** Requests slower than this are flagged (`attributes.slow = true`) and passed to `onSlowRequest`. Disabled by default. */
  slowRequestThresholdMs?: number;
  /** DB queries (via `trackQuery`) slower than this are flagged and passed to `onSlowQuery`. Disabled by default. */
  slowQueryThresholdMs?: number;
  /** Called whenever a request exceeds `slowRequestThresholdMs`. */
  onSlowRequest?: (info: { name: string; method: string; url: string; duration: number; statusCode: number }) => void;
  /** Called whenever a `trackQuery` call exceeds `slowQueryThresholdMs`. */
  onSlowQuery?: (info: { name: string; duration: number; status: 'ok' | 'error' }) => void;
  /** Called when the SDK itself fails; defaults to a silent no-op. */
  onError?: (err: unknown) => void;
}

export class ObservabilitySDK {
  private appName: string;
  private adapter: StorageAdapter;
  private ignoreRoutes: string[];
  private maskHeaders: string[];
  private redactBodyFields: string[];
  private maxBodyBytes: number;
  private captureRequestBody: boolean;
  private captureResponseBody: boolean;
  private sampleRate: number;
  private slowRequestThresholdMs: number | undefined;
  private slowQueryThresholdMs: number | undefined;
  private onSlowRequest: ObservabilitySDKOptions['onSlowRequest'];
  private onSlowQuery: ObservabilitySDKOptions['onSlowQuery'];
  private buffer: EventBuffer;
  private onError: (err: unknown) => void;
  private retentionTimer: NodeJS.Timeout | null = null;

  constructor(options: ObservabilitySDKOptions) {
    if (!options || !options.adapter) throw new Error('adapter is required');
    this.appName = options.appName || 'unknown';
    this.adapter = options.adapter;
    this.ignoreRoutes = [...(options.ignoreRoutes ?? []), '/observability'];
    this.maskHeaders = (options.maskHeaders ?? ['authorization', 'cookie', 'set-cookie', 'x-api-key']).map((h) =>
      h.toLowerCase(),
    );
    this.redactBodyFields = [
      ...new Set(
        [...DEFAULT_REDACT_FIELDS, ...(options.redactBodyFields ?? [])].map((f) => f.toLowerCase()),
      ),
    ];
    this.maxBodyBytes = options.maxBodyBytes ?? 8192;
    this.captureRequestBody = options.captureRequestBody ?? true;
    this.captureResponseBody = options.captureResponseBody ?? true;
    this.sampleRate = options.sampleRate ?? 1;
    this.slowRequestThresholdMs = options.slowRequestThresholdMs;
    this.slowQueryThresholdMs = options.slowQueryThresholdMs;
    this.onSlowRequest = options.onSlowRequest;
    this.onSlowQuery = options.onSlowQuery;
    this.onError = options.onError ?? (() => {});
    this.buffer = new EventBuffer(this.adapter, {
      ...(options.flushIntervalMs !== undefined ? { flushIntervalMs: options.flushIntervalMs } : {}),
      ...(options.maxBufferSize !== undefined ? { maxBufferSize: options.maxBufferSize } : {}),
      onError: this.onError,
    });
    if (options.retentionDays && this.adapter.deleteOlderThan) {
      this.startRetentionSweeper(options.retentionDays);
    }
  }

  middleware() {
    return (req: Request, res: Response, next: NextFunction) => {
      if (this.isIgnoredRoute(req.path)) return next();

      const incoming = parseTraceparent(req.headers['traceparent'] as string | undefined);
      const ctx = {
        traceId: incoming?.traceId ?? newTraceId(),
        spanId: newSpanId(),
      };
      res.setHeader('x-trace-id', ctx.traceId);

      const start = Date.now();
      let responseBody: any;
      if (this.captureResponseBody) {
        const originalSend = res.send.bind(res);
        (res as any).send = (body?: any) => {
          responseBody = body;
          return originalSend(body);
        };
      }

      res.on('finish', () => {
        try {
          this.recordHttpEvent({
            traceId: ctx.traceId,
            spanId: ctx.spanId,
            name: `${req.method} ${req.route?.path ?? req.path}`,
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            duration: Date.now() - start,
            ip: req.ip,
            headers: req.headers,
            query: req.query,
            body: req.body,
            responseBody,
          });
        } catch (err) {
          this.onError(err);
        }
      });

      runWithTrace(ctx, () => next());
    };
  }

  /** True when `path` should be skipped (the dashboard is always ignored). */
  isIgnoredRoute(path: string): boolean {
    return this.ignoreRoutes.some((route) => path.startsWith(route));
  }

  /**
   * Records a completed HTTP request as a 'request' event, applying the
   * same redaction/masking/capping/sampling rules as {@link middleware}.
   * Framework integrations that can't reuse the Express middleware (Nest on
   * Fastify, AdonisJS, ...) call this directly once they know the outcome.
   */
  recordHttpEvent(evt: {
    traceId: string;
    spanId: string;
    method: string;
    url: string;
    statusCode: number;
    duration: number;
    name?: string;
    ip?: string | undefined;
    headers?: unknown;
    query?: unknown;
    body?: unknown;
    responseBody?: unknown;
  }): void {
    const isError = evt.statusCode >= 500;
    if (!isError && this.sampleRate < 1 && Math.random() >= this.sampleRate) return;

    const name = evt.name ?? `${evt.method} ${evt.url}`;
    const isSlow = this.slowRequestThresholdMs !== undefined && evt.duration >= this.slowRequestThresholdMs;
    if (isSlow) {
      this.onSlowRequest?.({ name, method: evt.method, url: evt.url, duration: evt.duration, statusCode: evt.statusCode });
    }

    this.record({
      traceId: evt.traceId,
      type: 'request',
      name,
      status: isError ? 'error' : 'ok',
      method: evt.method,
      url: evt.url,
      statusCode: evt.statusCode,
      duration: evt.duration,
      request: {
        ip: evt.ip,
        headers: this.maskRequestHeaders(evt.headers),
        query: redactFields(evt.query, this.redactBodyFields),
        body: this.captureRequestBody
          ? capBody(redactFields(evt.body, this.redactBodyFields), this.maxBodyBytes)
          : undefined,
      },
      response: {
        body: capBody(this.parseCapturedBody(evt.responseBody), this.maxBodyBytes),
      },
      attributes: { spanId: evt.spanId, ...(isSlow ? { slow: true } : {}) },
    });
  }

  errorHandler() {
    return (err: any, req: Request, res: Response, next: NextFunction) => {
      try {
        this.record({
          type: 'error',
          status: 'error',
          name: err?.name || 'Error',
          method: req?.method,
          url: req?.originalUrl,
          message: err?.message,
          stack: err?.stack,
        });
      } catch (sdkErr) {
        this.onError(sdkErr);
      }
      next(err);
    };
  }

  /**
   * Record any event manually. traceId/appName/timestamp are filled in
   * from the current context when omitted. Never throws.
   */
  record(event: LogEntry): void {
    try {
      const ctx = getCurrentTrace();
      const ownSpanId = (event.attributes as Record<string, unknown> | undefined)?.['spanId'];
      const isParent = ctx && ctx.spanId !== ownSpanId;
      this.buffer.push({
        appName: this.appName,
        timestamp: new Date(),
        status: 'ok',
        ...(ctx ? { traceId: ctx.traceId } : {}),
        ...(isParent ? { parentId: ctx.spanId } : {}),
        ...event,
      });
    } catch (err) {
      this.onError(err);
    }
  }

  /** Record an exception outside the Express error pipeline (jobs, listeners, ...). */
  captureError(err: unknown, attributes?: Record<string, unknown>): void {
    const e = err instanceof Error ? err : new Error(String(err));
    this.record({
      type: 'error',
      status: 'error',
      name: e.name,
      message: e.message,
      ...(e.stack ? { stack: e.stack } : {}),
      ...(attributes ? { attributes } : {}),
    });
  }

  /**
   * Run a background job inside its own trace. Records duration and
   * success/failure; failures are recorded and rethrown to the caller.
   */
  async trackJob<T>(name: string, fn: () => Promise<T> | T, attributes?: Record<string, unknown>): Promise<T> {
    return this.trackSpan('job', name, fn, attributes);
  }

  /**
   * Wrap a scheduled task's handler so every run is recorded. Pass the
   * result to node-cron/setInterval/BullMQ/etc:
   *   cron.schedule('0 * * * *', sdk.trackCron('0 * * * *', 'cleanup', doCleanup));
   */
  trackCron(schedule: string, name: string, fn: () => Promise<unknown> | unknown): () => Promise<unknown> {
    return () => this.trackSpan('schedule', name, fn, { schedule });
  }

  /**
   * Wrap a DB call so its duration is recorded as a 'query' event on the
   * current trace, e.g.:
   *   sdk.trackQuery('User.findMany', () => prisma.user.findMany());
   * Queries slower than `slowQueryThresholdMs` are flagged (`attributes.slow`)
   * and passed to `onSlowQuery`. Failures are recorded and rethrown.
   */
  async trackQuery<T>(name: string, fn: () => Promise<T> | T, attributes?: Record<string, unknown>): Promise<T> {
    return this.trackSpan('query', name, fn, attributes);
  }

  private async trackSpan<T>(
    type: LogType,
    name: string,
    fn: () => Promise<T> | T,
    attributes?: Record<string, unknown>,
  ): Promise<T> {
    const parent = getCurrentTrace();
    const ctx = { traceId: parent?.traceId ?? newTraceId(), spanId: newSpanId() };
    const start = Date.now();
    try {
      const result = await runWithTrace(ctx, () => Promise.resolve(fn()));
      const duration = Date.now() - start;
      const isSlow = type === 'query' && this.slowQueryThresholdMs !== undefined && duration >= this.slowQueryThresholdMs;
      if (isSlow) this.onSlowQuery?.({ name, duration, status: 'ok' });
      this.record({
        traceId: ctx.traceId,
        type,
        name,
        status: 'ok',
        duration,
        attributes: { ...attributes, spanId: ctx.spanId, ...(isSlow ? { slow: true } : {}) },
      });
      return result;
    } catch (err: any) {
      const duration = Date.now() - start;
      const isSlow = type === 'query' && this.slowQueryThresholdMs !== undefined && duration >= this.slowQueryThresholdMs;
      if (isSlow) this.onSlowQuery?.({ name, duration, status: 'error' });
      this.record({
        traceId: ctx.traceId,
        type,
        name,
        status: 'error',
        duration,
        message: err?.message,
        stack: err?.stack,
        attributes: { ...attributes, spanId: ctx.spanId, ...(isSlow ? { slow: true } : {}) },
      });
      throw err;
    }
  }

  /**
   * Headers to attach to outbound HTTP calls so the receiving service
   * (running this SDK) joins the same trace.
   */
  traceHeaders(): Record<string, string> {
    const ctx = getCurrentTrace();
    return ctx ? { traceparent: formatTraceparent(ctx) } : {};
  }

  /** Force-write buffered events to storage. */
  flush(): Promise<void> {
    return this.buffer.flush();
  }

  /** Flush and stop timers. Call on graceful shutdown. */
  async shutdown(): Promise<void> {
    if (this.retentionTimer) clearInterval(this.retentionTimer);
    await this.buffer.shutdown();
  }

  private startRetentionSweeper(retentionDays: number): void {
    const sweep = async () => {
      try {
        await this.adapter.deleteOlderThan!(new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000));
      } catch (err) {
        this.onError(err);
      }
    };
    void sweep();
    this.retentionTimer = setInterval(sweep, 6 * 60 * 60 * 1000);
    this.retentionTimer.unref?.();
  }

  private parseCapturedBody(body: unknown): unknown {
    if (typeof body !== 'string') return body;
    try {
      return redactFields(JSON.parse(body), this.redactBodyFields);
    } catch {
      return body;
    }
  }

  private maskRequestHeaders(headers: any) {
    if (!headers) return {};
    const out: any = {};
    for (const [k, v] of Object.entries(headers)) {
      const key = (k || '').toLowerCase();
      out[key] = this.maskHeaders.includes(key) ? '[MASKED]' : v;
    }
    return out;
  }
}

export type { StorageAdapter, LogEntry, LogType, LogStatus, LogFilter, PaginationOptions, PaginatedResult } from './types';
export { getCurrentTrace, runWithTrace, formatTraceparent, parseTraceparent } from './context';
export { BaseAdapter } from './base.adapter';
