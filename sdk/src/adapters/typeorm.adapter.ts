import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types';
import type { Repository } from 'typeorm';

export class TypeORMAdapter extends BaseAdapter {
 private repo: Repository<any>;

 constructor(repo: Repository<any>) {
  super();
  this.repo = repo;
 }

 async save(log: LogEntry): Promise<void> {
  await this.repo.save(log);
 }

 async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [rows, total] = await this.repo.findAndCount({
   order: { timestamp: 'DESC' },
   skip: (page - 1) * pageSize,
   take: pageSize,
  });

  return { data: rows, total, page, pageSize };
 }

 async getByAppName(appName: string, options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [rows, total] = await this.repo.findAndCount({
   where: { appName },
   order: { timestamp: 'DESC' },
   skip: (page - 1) * pageSize,
   take: pageSize,
  });

  return { data: rows, total, page, pageSize };
 }
}
