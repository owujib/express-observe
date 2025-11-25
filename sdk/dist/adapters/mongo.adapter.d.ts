import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types';
import type { Model } from 'mongoose';
export declare class MongoAdapter extends BaseAdapter {
    private model;
    constructor(model: Model<any>);
    save(log: LogEntry): Promise<void>;
    getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
    getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
}
//# sourceMappingURL=mongo.adapter.d.ts.map