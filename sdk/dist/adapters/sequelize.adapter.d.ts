import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types';
import type { Model, ModelStatic } from 'sequelize';
export declare class SequelizeAdapter extends BaseAdapter {
    private model;
    constructor(model: ModelStatic<Model>);
    save(log: LogEntry): Promise<void>;
    getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
    getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
    getByRequestLogId(id: string | number): Promise<LogEntry | null>;
}
//# sourceMappingURL=sequelize.adapter.d.ts.map