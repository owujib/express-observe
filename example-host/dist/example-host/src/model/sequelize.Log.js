"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defineLogModel = defineLogModel;
const sequelize_1 = require("sequelize");
function defineLogModel(sequelize) {
    const Log = sequelize.define('Log', {
        appName: sequelize_1.DataTypes.STRING,
        type: sequelize_1.DataTypes.STRING,
        method: sequelize_1.DataTypes.STRING,
        url: sequelize_1.DataTypes.STRING,
        statusCode: sequelize_1.DataTypes.INTEGER,
        duration: sequelize_1.DataTypes.FLOAT,
        timestamp: sequelize_1.DataTypes.DATE,
        request: sequelize_1.DataTypes.JSONB,
        response: sequelize_1.DataTypes.JSONB,
        message: sequelize_1.DataTypes.STRING,
        stack: sequelize_1.DataTypes.TEXT,
    }, {
        tableName: 'logs',
        timestamps: false,
    });
    return Log;
}
