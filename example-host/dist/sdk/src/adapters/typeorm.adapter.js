import { BaseAdapter } from '../base.adapter';
export class TypeORMAdapter extends BaseAdapter {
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
