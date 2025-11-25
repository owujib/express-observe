import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types';
import type { Model, ModelStatic } from 'sequelize';

export class SequelizeAdapter extends BaseAdapter {
 private model: ModelStatic<Model>;

 constructor(model: ModelStatic<Model>) {
  super();
  this.model = model;
 }

 async save(log: LogEntry): Promise<void> {
  await this.model.create(log as any);
 }

 async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [rows, total] = await Promise.all([
   this.model.findAll({
    order: [['timestamp', 'DESC']],
    offset: (page - 1) * pageSize,
    limit: pageSize,
   }),
   this.model.count(),
  ]);

  return {
   data: rows.map((r) => r.toJSON() as LogEntry),
   total,
   page,
   pageSize,
  };
 }

 async getByAppName(appName: string, options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [rows, total] = await Promise.all([
   this.model.findAll({
    where: { appName },
    order: [['timestamp', 'DESC']],
    offset: (page - 1) * pageSize,
    limit: pageSize,
   }),
   this.model.count({ where: { appName } }),
  ]);

  return {
   data: rows.map((r) => r.toJSON() as LogEntry),
   total,
   page,
   pageSize,
  };
 }

 async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
  return this.model.findOne({
   where: {
    id,
   },
  }) as LogEntry;
 }
}
