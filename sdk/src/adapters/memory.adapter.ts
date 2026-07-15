import { BaseAdapter } from '../base.adapter';
import type { LogEntry, LogFilter, PaginatedResult, PaginationOptions } from '../types';

/**
 * Zero-dependency in-memory store. Handy for local development, demos and
 * tests — events are lost on restart and capped at `maxEntries`.
 */
export class MemoryAdapter extends BaseAdapter {
  private entries: LogEntry[] = [];
  private nextId = 1;
  private maxEntries: number;

  constructor(options: { maxEntries?: number } = {}) {
    super();
    this.maxEntries = options.maxEntries ?? 5000;
  }

  async save(log: LogEntry): Promise<void> {
    this.entries.push({ ...log, id: log.id ?? String(this.nextId++) });
    if (this.entries.length > this.maxEntries) {
      this.entries.splice(0, this.entries.length - this.maxEntries);
    }
  }

  override async saveMany(logs: LogEntry[]): Promise<void> {
    for (const log of logs) await this.save(log);
  }

  override async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
    return this.getFiltered(options);
  }

  override async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;
    const search = filter.search?.toLowerCase();

    const matches = this.entries.filter((e) => {
      if (filter.appName && e.appName !== filter.appName) return false;
      if (filter.type && e.type !== filter.type) return false;
      if (filter.method && e.method?.toUpperCase() !== filter.method.toUpperCase()) return false;
      if (filter.statusClass && Math.floor((e.statusCode ?? 0) / 100) !== filter.statusClass) return false;
      if (filter.from && (!e.timestamp || e.timestamp < filter.from)) return false;
      if (filter.to && (!e.timestamp || e.timestamp > filter.to)) return false;
      if (search) {
        const haystack = `${e.url ?? ''} ${e.name ?? ''} ${e.message ?? ''}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    matches.sort((a, b) => (b.timestamp?.getTime() ?? 0) - (a.timestamp?.getTime() ?? 0));

    return {
      data: matches.slice((page - 1) * pageSize, page * pageSize),
      total: matches.length,
      page,
      pageSize,
    };
  }

  override async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
    return this.entries.find((e) => String(e.id) === String(id)) ?? null;
  }

  override async deleteOlderThan(cutoff: Date): Promise<void> {
    this.entries = this.entries.filter((e) => !e.timestamp || e.timestamp >= cutoff);
  }
}
