import { BaseAdapter } from '../base.adapter';
import type { LogEntry, LogFilter, PaginatedResult, PaginationOptions } from '../types';
import type { Repository } from 'typeorm';
import { Between, ILike, LessThan, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';

export class TypeORMAdapter extends BaseAdapter {
  private repo: Repository<any>;

  constructor(repo: Repository<any>) {
    super();
    this.repo = repo;
  }

  async save(log: LogEntry): Promise<void> {
    await this.repo.save(log);
  }

  override async saveMany(logs: LogEntry[]): Promise<void> {
    await this.repo.save(logs);
  }

  override async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
    return this.getFiltered(options);
  }

  override async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;

    const base: Record<string, unknown> = {};
    if (filter.appName) base.appName = filter.appName;
    if (filter.type) base.type = filter.type;
    if (filter.method) base.method = filter.method.toUpperCase();
    if (filter.statusClass) {
      base.statusCode = Between(filter.statusClass * 100, filter.statusClass * 100 + 99);
    }
    if (filter.from && filter.to) base.timestamp = Between(filter.from, filter.to);
    else if (filter.from) base.timestamp = MoreThanOrEqual(filter.from);
    else if (filter.to) base.timestamp = LessThanOrEqual(filter.to);

    // OR across searchable columns, ANDed with the rest of the filter
    const where = filter.search
      ? [
          { ...base, url: ILike(`%${filter.search}%`) },
          { ...base, name: ILike(`%${filter.search}%`) },
          { ...base, message: ILike(`%${filter.search}%`) },
        ]
      : base;

    const [rows, total] = await this.repo.findAndCount({
      where: where as any,
      order: { timestamp: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return { data: rows, total, page, pageSize };
  }

  override async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
    return this.repo.findOne({ where: { id } });
  }

  override async deleteOlderThan(cutoff: Date): Promise<void> {
    await this.repo.delete({ timestamp: LessThan(cutoff) });
  }
}
