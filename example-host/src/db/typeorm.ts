import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { LogEntity } from '../model/typeorm.Log';

export async function createTypeORMDataSource(connectionString = process.env.SQL_URL) {
 const ds = new DataSource({
  type: 'postgres',
  url: connectionString,
  synchronize: true,
  entities: [LogEntity],
 });
 await ds.initialize();
 return ds;
}
