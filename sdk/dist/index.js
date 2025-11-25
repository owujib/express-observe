"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ObservabilitySDK = void 0;
class ObservabilitySDK {
    appName;
    adapter;
    ignoreRoutes;
    maskHeaders;
    constructor(options) {
        if (!options || !options.adapter)
            throw new Error('adapter is required');
        this.appName = options.appName || 'unknown';
        this.adapter = options.adapter;
        this.ignoreRoutes = options.ignoreRoutes || [];
        this.maskHeaders = (options.maskHeaders || ['authorization', 'cookie']).map((h) => h.toLowerCase());
    }
    middleware() {
        return (req, res, next) => {
            if (this.ignoreRoutes.includes(req.path))
                return next();
            const start = Date.now();
            const originalSend = res.send.bind(res);
            let responseBody;
            // capture response body
            res.send = (body) => {
                responseBody = body;
                return originalSend(body);
            };
            res.on('finish', async () => {
                try {
                    const log = {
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
                }
                catch (err) {
                    // swallow adapter errors - do not crash host app
                    throw err;
                }
            });
            next();
        };
    }
    errorHandler() {
        return async (err, req, res, next) => {
            const errorLog = {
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
    maskRequestHeaders(headers) {
        if (!headers)
            return {};
        const out = {};
        for (const [k, v] of Object.entries(headers)) {
            const key = (k || '').toLowerCase();
            out[key] = this.maskHeaders.includes(key) ? '[MASKED]' : v;
        }
        return out;
    }
}
exports.ObservabilitySDK = ObservabilitySDK;
//# sourceMappingURL=index.js.map