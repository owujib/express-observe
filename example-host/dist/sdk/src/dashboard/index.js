import { renderDashboard } from './util';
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
    router.get('/', async (req, res) => {
        const page = Number(req.query.page) || 1;
        const pageSize = Number(req.query.pageSize) || 50;
        const logs = await adapter.getAll({ page, pageSize });
        const html = renderDashboard({
            logs: logs.data,
            page: logs.page,
            total: logs.total,
            pageSize: logs.pageSize,
        });
        res.send(html);
    });
    app.use('/observability', router);
}
module.exports = { mountObservabilityDashboard };
