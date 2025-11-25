import type { Request, Response, NextFunction } from 'express';
import type { StorageAdapter } from './types';
export interface ObservabilitySDKOptions {
    appName: string;
    adapter: StorageAdapter;
    ignoreRoutes?: string[];
    maskHeaders?: string[];
}
export declare class ObservabilitySDK {
    private appName;
    private adapter;
    private ignoreRoutes;
    private maskHeaders;
    constructor(options: ObservabilitySDKOptions);
    middleware(): (req: Request, res: Response, next: NextFunction) => void;
    errorHandler(): (err: any, req: Request, res: Response, next: NextFunction) => Promise<void>;
    private maskRequestHeaders;
}
//# sourceMappingURL=index.d.ts.map