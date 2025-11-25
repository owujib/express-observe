"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const util_1 = require("./util");
require('reflect-metadata');
const express = require('express');
const path = require('path');
function mountObservabilityDashboard(app, adapter) {
    const router = express.Router();
    router.get('/api/logs', async (req, res) => {
        const page = Number(req.query.page) || 1;
        const pageSize = Number(req.query.pageSize) || 50;
        const logs = await adapter.getAll({ page, pageSize });
        res.json(logs);
    });
    router.get('/api/logs/:id', async (req, res) => {
        const logs = await adapter.getByRequestLogId(req.params?.id);
        res.json(logs);
    });
    router.get('/', async (req, res) => {
        const page = Number(req.query.page) || 1;
        const pageSize = Number(req.query.pageSize) || 50;
        const logs = await adapter.getAll({ page, pageSize });
        const html = (0, util_1.renderDashboard)({
            logs: logs.data,
            page: logs.page,
            total: logs.total,
            pageSize: logs.pageSize,
        });
        res.send(html);
    });
    router.get('/:id', async (req, res) => {
        const log = await adapter.getByRequestLogId(req.params?.id);
        const html = (0, util_1.renderLogDetails)({
            log: log,
        });
        res.send(html);
    });
    app.use('/observability', router);
}
module.exports = { mountObservabilityDashboard };
//# sourceMappingURL=index.js.map