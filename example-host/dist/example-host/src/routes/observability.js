"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createObservabilityRoutes = createObservabilityRoutes;
const express_1 = __importDefault(require("express"));
function createObservabilityRoutes(adapter) {
    const router = express_1.default.Router();
    router.get('/logs', async (req, res) => {
        try {
            const { appName, limit } = req.query;
            let logs;
            if (appName && adapter.getByAppName)
                logs = await adapter.getByAppName(String(appName), Number(limit) || 100);
            else if (adapter.getAll)
                logs = await adapter.getAll(Number(limit) || 100);
            else
                logs = [];
            res.json(logs);
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    router.post('/logs', async (req, res) => {
        try {
            await adapter.save(req.body);
            res.status(201).json({ success: true });
        }
        catch (err) {
            res.status(500).json({ error: err.message });
        }
    });
    return router;
}
