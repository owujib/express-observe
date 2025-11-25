import type { Request, Response, NextFunction } from 'express';
import type { StorageAdapter, LogEntry } from './types';

//TODO: store ip address
//TODO: add server auth for authorized users and permission
export interface ObservabilitySDKOptions {
 appName: string;
 adapter: StorageAdapter;
 ignoreRoutes?: string[];
 maskHeaders?: string[];
}

export class ObservabilitySDK {
 private appName: string;
 private adapter: StorageAdapter;
 private ignoreRoutes: string[];
 private maskHeaders: string[];

 constructor(options: ObservabilitySDKOptions) {
  if (!options || !options.adapter) throw new Error('adapter is required');
  this.appName = options.appName || 'unknown';
  this.adapter = options.adapter;
  this.ignoreRoutes = options.ignoreRoutes || [];
  this.maskHeaders = (options.maskHeaders || ['authorization', 'cookie']).map((h) => h.toLowerCase());
 }

 middleware() {
  return (req: Request, res: Response, next: NextFunction) => {
   if (this.ignoreRoutes.includes(req.path)) return next();

   const start = Date.now();
   const originalSend = res.send.bind(res);

   let responseBody: any;
   // capture response body
   (res as any).send = (body?: any) => {
    responseBody = body;
    return originalSend(body);
   };

   res.on('finish', async () => {
    try {
     const log: LogEntry = {
      appName: this.appName,
      type: 'request',
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: Date.now() - start,
      timestamp: new Date(),
      request: {
       headers: this.maskRequestHeaders(req.headers),
       query: req.query,
       body: req.body,
      },
      response: {
       body: responseBody,
      },
     };
     await this.adapter.save(log);
    } catch (err) {
     // swallow adapter errors - do not crash host app
     throw err;
    }
   });

   next();
  };
 }

 errorHandler() {
  return async (err: any, req: Request, res: Response, next: NextFunction) => {
   const errorLog: LogEntry = {
    appName: this.appName,
    type: 'error',
    method: req?.method,
    url: req?.originalUrl,
    message: err?.message,
    stack: err?.stack,
    timestamp: new Date(),
   };
   await this.adapter.save(errorLog);

   next(err);
  };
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
