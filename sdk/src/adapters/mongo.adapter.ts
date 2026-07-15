import { BaseAdapter } from '../base.adapter';
import type { LogEntry, LogFilter, PaginatedResult, PaginationOptions } from '../types';
import type { Model } from 'mongoose';

export class MongoAdapter extends BaseAdapter {
  private model: Model<any>;

  constructor(model: Model<any>) {
    super();
    this.model = model;
  }

  async save(log: LogEntry): Promise<void> {
    await this.model.create(log);
  }

  override async saveMany(logs: LogEntry[]): Promise<void> {
    await this.model.insertMany(logs, { ordered: false });
  }

  override async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
    return this.getFiltered(options);
  }

  override async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;

    const query: Record<string, unknown> = {};
    if (filter.appName) query.appName = filter.appName;
    if (filter.type) query.type = filter.type;
    if (filter.method) query.method = filter.method.toUpperCase();
    if (filter.statusClass) {
      query.statusCode = { $gte: filter.statusClass * 100, $lt: (filter.statusClass + 1) * 100 };
    }
    if (filter.search) {
      const rx = new RegExp(filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ url: rx }, { name: rx }, { message: rx }];
    }
    if (filter.from || filter.to) {
      query.timestamp = {
        ...(filter.from ? { $gte: filter.from } : {}),
        ...(filter.to ? { $lte: filter.to } : {}),
      };
    }

    const [rows, total] = await Promise.all([
      this.model
        .find(query)
        .sort({ timestamp: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      this.model.countDocuments(query),
    ]);

    return { data: rows.map(normalizeId), total, page, pageSize };
  }

  override async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
    const row = await this.model.findById(id).lean();
    return row ? normalizeId(row) : null;
  }

  override async deleteOlderThan(cutoff: Date): Promise<void> {
    await this.model.deleteMany({ timestamp: { $lt: cutoff } });
  }
}

function normalizeId(row: any): LogEntry {
  const { _id, __v, ...rest } = row;
  return { id: _id?.toString(), ...rest };
}
