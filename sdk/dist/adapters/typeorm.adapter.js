"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TypeORMAdapter = void 0;
const base_adapter_1 = require("../base.adapter");
class TypeORMAdapter extends base_adapter_1.BaseAdapter {
    repo;
    constructor(repo) {
        super();
        this.repo = repo;
    }
    async save(log) {
        await this.repo.save(log);
    }
    async getAll(options = {}) {
        const page = options.page ?? 1;
        const pageSize = options.pageSize ?? 50;
        const [rows, total] = await this.repo.findAndCount({
            order: { timestamp: 'DESC' },
            skip: (page - 1) * pageSize,
            take: pageSize,
        });
        return { data: rows, total, page, pageSize };
    }
    async getByAppName(appName, options = {}) {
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
exports.TypeORMAdapter = TypeORMAdapter;
//# sourceMappingURL=typeorm.adapter.js.map