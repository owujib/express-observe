import { HttpException } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter, INestApplication, NestMiddleware } from '@nestjs/common';
import type { Application, NextFunction, Request, Response } from 'express';
import type { ObservabilitySDK } from '../index';
import { mountObservabilityDashboard as mountExpressDashboard } from '../dashboard';
import type { DashboardOptions } from '../dashboard';
import type { StorageAdapter } from '../types';

/**
 * Nest's default HTTP adapter runs on Express, so the request/response
 * objects it hands middleware are plain Express ones - this just delegates
 * to the same `sdk.middleware()` used by a bare Express app. Register in
 * AppModule#configure:
 *   consumer.apply(new ObservabilityMiddleware(sdk)).forRoutes('*');
 * (If the app runs on the Fastify adapter instead, use the Express
 * middleware directly against Fastify's `.raw` req/res, or record events
 * manually with `sdk.recordHttpEvent()`.)
 */
export class ObservabilityMiddleware implements NestMiddleware {
  constructor(private readonly sdk: ObservabilitySDK) {}

  use(req: Request, res: Response, next: NextFunction): void {
    this.sdk.middleware()(req, res, next);
  }
}

/**
 * Nest's router resolves and sends the response itself before an exception
 * ever reaches Express's error-handling middleware, so `sdk.errorHandler()`
 * won't see it. Register this globally to capture every thrown error:
 *   app.useGlobalFilters(new ObservabilityExceptionFilter(sdk));
 * It records the error then reproduces Nest's default error response, so
 * it's safe to use as the only filter in the app.
 */
export class ObservabilityExceptionFilter implements ExceptionFilter {
  constructor(private readonly sdk: ObservabilitySDK) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const isHttpException = exception instanceof HttpException;
    const statusCode = isHttpException ? exception.getStatus() : 500;
    const err = exception instanceof Error ? exception : new Error(String(exception));

    this.sdk.captureError(err, { method: req?.method, url: req?.originalUrl, statusCode });

    if (!res.headersSent) {
      const body = isHttpException ? exception.getResponse() : { statusCode, message: err.message };
      res.status(statusCode).json(body);
    }
  }
}

/**
 * Nest's default HTTP adapter is Express under the hood, so the dashboard's
 * Express router (login page, `guard`, `auth`, etc. — see
 * `DashboardOptions`) mounts the same way it would on a bare Express app;
 * this just reaches into Nest for the underlying instance. Call it after
 * `app.init()` (or `app.listen()`):
 *   mountObservabilityDashboard(app, adapter, { basicAuth: {...} });
 * Not supported when the app runs on the Fastify adapter — Fastify's
 * request/response objects aren't Express's, so the dashboard router can't
 * mount on it. There's no Fastify-native dashboard yet.
 */
export function mountObservabilityDashboard(
  app: INestApplication,
  adapter: StorageAdapter,
  options?: DashboardOptions,
) {
  const instance = app.getHttpAdapter().getInstance() as Application;
  return mountExpressDashboard(instance, adapter, options);
}
