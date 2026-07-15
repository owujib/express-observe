import { newSpanId, newTraceId, parseTraceparent, runWithTrace } from '../context';
import type { ObservabilitySDK } from '../index';

type NextFn = () => Promise<void>;

/**
 * Structural subset of Adonis's `HttpContext` - narrow enough that a real
 * one satisfies it, without depending on `@adonisjs/core`'s subpath type
 * exports (which need `moduleResolution: bundler`/`node16` to resolve).
 */
interface AdonisHttpContextLike {
  request: {
    url(includeQueryString?: boolean): string;
    method(): string;
    ip(): string;
    header(name: string): string | undefined;
    headers(): Record<string, unknown>;
    qs(): Record<string, unknown>;
    body(): unknown;
  };
  response: {
    header(name: string, value: string): void;
    response: { statusCode: number };
  };
}

/**
 * AdonisJS doesn't hand middleware an Express req/res, so it can't reuse
 * `sdk.middleware()`. This builds an equivalent Adonis middleware that
 * records the same 'request' event shape via `sdk.recordHttpEvent()`.
 * Register in start/kernel.ts:
 *   router.use([() => import('#middleware/observability_middleware')])
 * where that file exports `createObservabilityMiddleware(sdk)`.
 */
export function createObservabilityMiddleware(sdk: ObservabilitySDK) {
  return async function observabilityMiddleware(
    { request, response }: AdonisHttpContextLike,
    next: NextFn,
  ): Promise<void> {
    if (sdk.isIgnoredRoute(request.url())) {
      await next();
      return;
    }

    const incoming = parseTraceparent(request.header('traceparent'));
    const ctx = { traceId: incoming?.traceId ?? newTraceId(), spanId: newSpanId() };
    response.header('x-trace-id', ctx.traceId);
    const start = Date.now();

    try {
      await runWithTrace(ctx, next);
      sdk.recordHttpEvent({
        traceId: ctx.traceId,
        spanId: ctx.spanId,
        method: request.method(),
        url: request.url(true),
        statusCode: response.response.statusCode,
        duration: Date.now() - start,
        ip: request.ip(),
        headers: request.headers(),
        query: request.qs(),
        body: request.body(),
      });
    } catch (err: any) {
      sdk.recordHttpEvent({
        traceId: ctx.traceId,
        spanId: ctx.spanId,
        method: request.method(),
        url: request.url(true),
        statusCode: err?.status ?? 500,
        duration: Date.now() - start,
        ip: request.ip(),
        headers: request.headers(),
        query: request.qs(),
        body: request.body(),
      });
      sdk.captureError(err, { spanId: ctx.spanId });
      throw err;
    }
  };
}
