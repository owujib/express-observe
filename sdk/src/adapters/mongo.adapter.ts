import { BaseAdapter } from '../base.adapter';
import type { LogEntry, PaginatedResult, PaginationOptions } from '../types';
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

 async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [rows, total] = await Promise.all([
   this.model
    .find()
    .sort({ timestamp: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .lean(),
   this.model.countDocuments(),
  ]);

  return {
   data: rows as LogEntry[],
   total,
   page,
   pageSize,
  };
 }

 async getByAppName(appName: string, options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 50;

  const [rows, total] = await Promise.all([
   this.model
    .find({ appName })
    .sort({ timestamp: -1 })
    .skip((page - 1) * pageSize)
    .limit(pageSize)
    .lean(),
   this.model.countDocuments({ appName }),
  ]);

  return {
   data: rows as LogEntry[],
   total,
   page,
   pageSize,
  };
 }
}
