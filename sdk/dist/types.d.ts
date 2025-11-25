export type LogType = 'request' | 'error';
export interface LogEntry {
    appName?: string;
    type?: LogType;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    timestamp?: Date;
    request?: any;
    response?: any;
    message?: string;
    stack?: string;
    id?: string | number;
}
export interface StorageAdapter {
    save(log: LogEntry): Promise<void>;
    getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
    getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
}
export interface PaginationOptions {
    page?: number;
    pageSize?: number;
}
export interface PaginatedResult<T> {
    data: T[];
    total: number;
    page: number;
    pageSize: number;
}
//# sourceMappingURL=types.d.ts.map