"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PrismaAdapter = void 0;
const base_adapter_1 = require("../base.adapter");
class PrismaAdapter extends base_adapter_1.BaseAdapter {
    prisma;
    constructor(prisma) {
        super();
        this.prisma = prisma;
    }
    async save(log) {
        // prisma client must have model Log defined in schema.prisma
        await this.prisma.log.create({ data: log });
    }
    async getAll(options = {}) {
        const page = options.page ?? 1;
        const pageSize = options.pageSize ?? 50;
        const [data, total] = await Promise.all([
            this.prisma.log.findMany({
                orderBy: { timestamp: 'desc' },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            this.prisma.log.count(),
        ]);
        return { data, total, page, pageSize };
    }
    async getByAppName(appName, options = {}) {
        const page = options.page ?? 1;
        const pageSize = options.pageSize ?? 50;
        const [data, total] = await Promise.all([
            this.prisma.log.findMany({
                where: { appName },
                orderBy: { timestamp: 'desc' },
                skip: (page - 1) * pageSize,
                take: pageSize,
            }),
            this.prisma.log.count({
                where: { appName },
            }),
        ]);
        return { data, total, page, pageSize };
    }
}
exports.PrismaAdapter = PrismaAdapter;
//# sourceMappingURL=prisma.adapter.js.map