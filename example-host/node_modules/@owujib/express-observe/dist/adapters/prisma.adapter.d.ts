import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types.js';
import type { PrismaClient } from '@prisma/client';
export declare class PrismaAdapter extends BaseAdapter {
    private prisma;
    constructor(prisma: PrismaClient);
    save(log: LogEntry): Promise<void>;
    getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
    getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;
}
//# sourceMappingURL=prisma.adapter.d.ts.map