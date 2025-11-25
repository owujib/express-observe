"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MongoAdapter = void 0;
const base_adapter_1 = require("../base.adapter");
class MongoAdapter extends base_adapter_1.BaseAdapter {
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
            this.model
                .find()
                .sort({ timestamp: -1 })
                .skip((page - 1) * pageSize)
                .limit(pageSize)
                .lean(),
            this.model.countDocuments(),
        ]);
        return {
            data: rows,
            total,
            page,
            pageSize,
        };
    }
    async getByAppName(appName, options = {}) {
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
            data: rows,
            total,
            page,
            pageSize,
        };
    }
}
exports.MongoAdapter = MongoAdapter;
//# sourceMappingURL=mongo.adapter.js.map