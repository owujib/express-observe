import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types.js';
import type { PrismaClient } from '@prisma/client';

export class PrismaAdapter extends BaseAdapter {
 private prisma: PrismaClient;

 constructor(prisma: PrismaClient) {
  super();
  this.prisma = prisma;
 }

 async save(log: LogEntry): Promise<void> {
  // prisma client must have model Log defined in schema.prisma
  await this.prisma.log.create({ data: log as any });
 }

 async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [data, total] = await Promise.all([
   this.prisma.log.findMany({
    orderBy: { timestamp: 'desc' },
    skip: (page - 1) * pageSize,
    take: pageSize,
   }),
   this.prisma.log.count(),
  ]);

  return { data, total, page, pageSize };
 }

 async getByAppName(appName: string, options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [data, total] = await Promise.all([
   this.prisma.log.findMany({
    where: { appName },
    orderBy: { timestamp: 'desc' },
    skip: (page - 1) * pageSize,
    take: pageSize,
   }),
   this.prisma.log.count({
    where: { appName },
   }),
  ]);

  return { data, total, page, pageSize };
 }
}
