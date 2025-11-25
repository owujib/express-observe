import { Sequelize } from 'sequelize';

export function createSequelize(connectionString = process.env.SQL_URL || 'postgres://user:pass@localhost:5432/observability') {
 return new Sequelize(connectionString, { logging: false });
}
