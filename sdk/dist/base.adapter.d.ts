import type { StorageAdapter, LogEntry, PaginationOptions, PaginatedResult } from './types';
export declare abstract class BaseAdapter implements StorageAdapter {
    getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
    getByRequestLogId(id: string | number): Promise<LogEntry | null>;
    abstract save(log: LogEntry): Promise<void>;
    getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
}
//# sourceMappingURL=base.adapter.d.ts.map