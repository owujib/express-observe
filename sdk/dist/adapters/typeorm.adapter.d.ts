import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types';
import type { Repository } from 'typeorm';
export declare class TypeORMAdapter extends BaseAdapter {
    private repo;
    constructor(repo: Repository<any>);
    save(log: LogEntry): Promise<void>;
    getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
    getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
}
//# sourceMappingURL=typeorm.adapter.d.ts.map