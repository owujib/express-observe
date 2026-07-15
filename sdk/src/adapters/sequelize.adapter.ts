import { BaseAdapter } from '../base.adapter';
import type { LogEntry, LogFilter, PaginatedResult, PaginationOptions } from '../types';
import type { Model, ModelStatic } from 'sequelize';
import { Op } from 'sequelize';

export class SequelizeAdapter extends BaseAdapter {
  private model: ModelStatic<Model>;

  constructor(model: ModelStatic<Model>) {
    super();
    this.model = model;
  }

  async save(log: LogEntry): Promise<void> {
    await this.model.create(log as any);
  }

  override async saveMany(logs: LogEntry[]): Promise<void> {
    await this.model.bulkCreate(logs as any[]);
  }

  override async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
    return this.getFiltered(options);
  }

  override async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;

    const where: Record<string | symbol, unknown> = {};
    if (filter.appName) where.appName = filter.appName;
    if (filter.type) where.type = filter.type;
    if (filter.method) where.method = filter.method.toUpperCase();
    if (filter.statusClass) {
      where.statusCode = { [Op.gte]: filter.statusClass * 100, [Op.lt]: (filter.statusClass + 1) * 100 };
    }
    if (filter.search) {
      const like = { [Op.like]: `%${filter.search}%` };
      (where as any)[Op.or] = [{ url: like }, { name: like }, { message: like }];
    }
    if (filter.from || filter.to) {
      where.timestamp = {
        ...(filter.from ? { [Op.gte]: filter.from } : {}),
        ...(filter.to ? { [Op.lte]: filter.to } : {}),
      };
    }

    const { rows, count } = await this.model.findAndCountAll({
      where: where as any,
      order: [['timestamp', 'DESC']],
      offset: (page - 1) * pageSize,
      limit: pageSize,
    });

    return { data: rows.map((r) => r.toJSON() as LogEntry), total: count, page, pageSize };
  }

  override async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
    const row = await this.model.findOne({ where: { id } });
    return row ? (row.toJSON() as LogEntry) : null;
  }

  override async deleteOlderThan(cutoff: Date): Promise<void> {
    await this.model.destroy({ where: { timestamp: { [Op.lt]: cutoff } } });
  }
}
