"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTypeORMDataSource = createTypeORMDataSource;
require("reflect-metadata");
const typeorm_1 = require("typeorm");
const typeorm_Log_1 = require("../model/typeorm.Log");
async function createTypeORMDataSource(connectionString = process.env.SQL_URL) {
    const ds = new typeorm_1.DataSource({
        type: 'postgres',
        url: connectionString,
        synchronize: true,
        entities: [typeorm_Log_1.LogEntity],
    });
    await ds.initialize();
    return ds;
}
