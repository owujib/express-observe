import 'reflect-metadata';
import { DataSource } from 'typeorm';
export declare function createTypeORMDataSource(connectionString?: string): Promise<DataSource>;
