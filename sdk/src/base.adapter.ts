import type { StorageAdapter, LogEntry, LogFilter, PaginationOptions, PaginatedResult } from './types';

export abstract class BaseAdapter implements StorageAdapter {
  abstract save(log: LogEntry): Promise<void>;

  /** Override with a native bulk insert where the store supports one. */
  async saveMany(logs: LogEntry[]): Promise<void> {
    for (const log of logs) await this.save(log);
  }

  async getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>> {
    throw new Error('getAll not implemented');
  }

  async getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>> {
    return this.getFiltered({ appName, ...options });
  }

  /** Override with a store-native filtered query. */
  async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> {
    const { page, pageSize, ...rest } = filter;
    if (Object.values(rest).some((v) => v !== undefined)) {
      throw new Error('getFiltered not implemented');
    }
    return this.getAll({ ...(page !== undefined ? { page } : {}), ...(pageSize !== undefined ? { pageSize } : {}) });
  }

  async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
    throw new Error('getByRequestLogId not implemented');
  }

  /** Override to enable retention sweeping. */
  async deleteOlderThan(cutoff: Date): Promise<void> {
    throw new Error('deleteOlderThan not implemented');
  }
}
