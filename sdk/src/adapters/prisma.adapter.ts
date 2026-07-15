import { BaseAdapter } from '../base.adapter';
import type { LogEntry, LogFilter, PaginatedResult, PaginationOptions } from '../types';
import type { PrismaClient } from '@prisma/client';

export class PrismaAdapter extends BaseAdapter {
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    super();
    this.prisma = prisma;
  }

  private get log() {
    // prisma client must have model Log defined in schema.prisma
    return (this.prisma as any).log;
  }

  async save(log: LogEntry): Promise<void> {
    await this.log.create({ data: log });
  }

  override async saveMany(logs: LogEntry[]): Promise<void> {
    await this.log.createMany({ data: logs });
  }

  override async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
    return this.getFiltered(options);
  }

  override async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> {
    const page = filter.page ?? 1;
    const pageSize = filter.pageSize ?? 20;

    const where: Record<string, unknown> = {};
    if (filter.appName) where.appName = filter.appName;
    if (filter.type) where.type = filter.type;
    if (filter.method) where.method = filter.method.toUpperCase();
    if (filter.statusClass) {
      where.statusCode = { gte: filter.statusClass * 100, lt: (filter.statusClass + 1) * 100 };
    }
    if (filter.search) {
      where.OR = [
        { url: { contains: filter.search } },
        { name: { contains: filter.search } },
        { message: { contains: filter.search } },
      ];
    }
    if (filter.from || filter.to) {
      where.timestamp = {
        ...(filter.from ? { gte: filter.from } : {}),
        ...(filter.to ? { lte: filter.to } : {}),
      };
    }

    const [data, total] = await Promise.all([
      this.log.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.log.count({ where }),
    ]);

    return { data, total, page, pageSize };
  }

  override async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
    return this.log.findUnique({ where: { id: typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id } });
  }

  override async deleteOlderThan(cutoff: Date): Promise<void> {
    await this.log.deleteMany({ where: { timestamp: { lt: cutoff } } });
  }
}
