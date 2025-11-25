import type { StorageAdapter, LogEntry, PaginationOptions, PaginatedResult } from './types';

export abstract class BaseAdapter implements StorageAdapter {
 getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>> {
  throw new Error('Method not implemented.');
 }

 getByRequestLogId(id: string | number): Promise<LogEntry | null> {
  throw new Error('getByRequestLogId method not implemented.');
 }
 abstract save(log: LogEntry): Promise<void>;
 async getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>> {
  throw new Error('getAll not implemented');
 }
}
