import { BaseAdapter } from '../base.adapter';
export class SequelizeAdapter extends BaseAdapter {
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
}
