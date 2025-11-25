"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SequelizeAdapter = void 0;
const base_adapter_1 = require("../base.adapter");
class SequelizeAdapter extends base_adapter_1.BaseAdapter {
    model;
    constructor(model) {
        super();
        this.model = model;
    }
    async save(log) {
        await this.model.create(log);
    }
    async getAll(options = {}) {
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
            data: rows.map((r) => r.toJSON()),
            total,
            page,
            pageSize,
        };
    }
    async getByAppName(appName, options = {}) {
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
            data: rows.map((r) => r.toJSON()),
            total,
            page,
            pageSize,
        };
    }
    async getByRequestLogId(id) {
        return this.model.findOne({
            where: {
                id,
            },
        });
    }
}
exports.SequelizeAdapter = SequelizeAdapter;
//# sourceMappingURL=sequelize.adapter.js.map