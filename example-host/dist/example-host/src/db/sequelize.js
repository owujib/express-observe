"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSequelize = createSequelize;
const sequelize_1 = require("sequelize");
function createSequelize(connectionString = process.env.SQL_URL || 'postgres://user:pass@localhost:5432/observability') {
    return new sequelize_1.Sequelize(connectionString, { logging: false });
}
