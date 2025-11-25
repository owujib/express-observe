"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
// import { ObservabilitySDK } from '@owujib/express-observe/dist';
// import { MongoAdapter } from '@owujib/express-observe/dist/adapters/mongo.adapter';
// import { SequelizeAdapter } from '@owujib/express-observe/dist/adapters/sequelize.adapter';
// import { TypeORMAdapter } from '@owujib/express-observe/dist/adapters/typeorm.adapter';
// import { PrismaAdapter } from '@owujib/express-observe/dist/adapters/prisma.adapter';
// import { RestAdapter } from '@owujib/express-observe/dist/adapters/rest.adapter';
const src_1 = require("../../sdk/src");
const mongo_adapter_1 = require("../../sdk/src/adapters/mongo.adapter");
const sequelize_adapter_1 = require("../../sdk/src/adapters/sequelize.adapter");
const typeorm_adapter_1 = require("../../sdk/src/adapters/typeorm.adapter");
const prisma_adapter_1 = require("../../sdk/src/adapters/prisma.adapter");
const rest_adapter_1 = require("../../sdk/src/adapters/rest.adapter");
const observability_1 = require("./routes/observability");
const Dashboard_1 = __importDefault(require("./views/Dashboard"));
/* DB imports - host app owns connections & models */
const mongoose_1 = require("./db/mongoose");
const mongoose_Log_1 = require("./model/mongoose.Log");
const sequelize_1 = require("./db/sequelize");
const sequelize_Log_1 = require("./model/sequelize.Log");
const typeorm_1 = require("./db/typeorm");
const typeorm_Log_1 = require("./model/typeorm.Log");
const client_1 = require("@prisma/client");
// import { mountObservabilityDashboard } from '@owujib/express-observe/dist/dashboard';
const dashboard_1 = require("../../sdk/src/dashboard");
const PORT = process.env.PORT || 5500;
const ADAPTER = process.env.OBS_ADAPTER || 'mongo'; // "mongo" | "sequelize" | "typeorm" | "prisma" | "rest"
async function main() {
    const app = (0, express_1.default)();
    app.use(express_1.default.json());
    let adapter;
    if (ADAPTER === 'mongo') {
        const mongoose = await (0, mongoose_1.connectMongoose)('mongodb://root:rootpassword@localhost:27019/admin');
        // host defines model earlier - using the file model import which referenced mongoose.model
        adapter = new mongo_adapter_1.MongoAdapter(mongoose_Log_1.Log);
        console.log('Using Mongo adapter');
    }
    else if (ADAPTER === 'sequelize') {
        const sequelize = (0, sequelize_1.createSequelize)('postgres://app_user:app_password@localhost:5436/app_db');
        const LogModel = (0, sequelize_Log_1.defineLogModel)(sequelize);
        // await sequelize.sync();
        adapter = new sequelize_adapter_1.SequelizeAdapter(LogModel);
        console.log('Using Sequelize adapter');
    }
    else if (ADAPTER === 'typeorm') {
        const ds = await (0, typeorm_1.createTypeORMDataSource)();
        const repo = ds.getRepository(typeorm_Log_1.LogEntity);
        adapter = new typeorm_adapter_1.TypeORMAdapter(repo);
        console.log('Using TypeORM adapter');
    }
    else if (ADAPTER === 'prisma') {
        const prisma = new client_1.PrismaClient();
        await prisma.$connect();
        adapter = new prisma_adapter_1.PrismaAdapter(prisma);
        console.log('Using Prisma adapter');
    }
    else if (ADAPTER === 'rest') {
        const endpoint = process.env.REST_ENDPOINT || 'http://localhost:6000';
        adapter = new rest_adapter_1.RestAdapter(endpoint, process.env.REST_API_KEY);
        console.log('Using REST adapter ->', endpoint);
    }
    else {
        throw new Error('Unknown adapter: ' + ADAPTER);
    }
    // create sdk and attach its middleware to host express app
    const sdk = new src_1.ObservabilitySDK({
        appName: process.env.APP_NAME || 'example-host',
        adapter,
        ignoreRoutes: ['/health', '/observability/api/logs', '/observability'],
    });
    app.use(sdk.middleware());
    app.use(sdk.errorHandler());
    (0, dashboard_1.mountObservabilityDashboard)(app, adapter);
    // Observability API routes served by host using the same adapter
    app.use('/observability/api', (0, observability_1.createObservabilityRoutes)(adapter));
    // SSR dashboard route - server-side renders and injects logs
    //  app.get('/observability', async (req, res) => {
    //   try {
    //    const logs = adapter.getAll ? await adapter.getAll(100) : [];
    //    const html = renderDashboard(logs);
    //    console.log(html);
    //    res.setHeader('Content-Type', 'text/html');
    //    res.send(html);
    //   } catch (err: any) {
    //    res.status(500).send('Failed to render dashboard: ' + err.message);
    //   }
    //  });
    app.get('/health', (_req, res) => res.json({ ok: true }));
    // sample app endpoints
    app.get('/', (req, res) => res.send('Hello from example host'));
    app.get('/error', () => {
        throw new Error('example error');
    });
    app.listen(PORT, () => {
        console.log(`Example host listening on http://localhost:${PORT} (adapter=${ADAPTER})`);
    });
    // helper to render SSR dashboard string
    function renderDashboard(logs) {
        const appHtml = typeof Dashboard_1.default === 'function' ? (0, Dashboard_1.default)({ logs }) : '';
        console.log(appHtml);
        return `<!doctype html><html><head><meta charset="utf-8"><title>Observability</title></head><body>${appHtml}</body></html>`;
    }
}
main().catch((err) => {
    console.error(err);
    process.exit(1);
});
