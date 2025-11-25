import express from 'express';
// import { ObservabilitySDK } from '@owujib/express-observe/dist';
// import { MongoAdapter } from '@owujib/express-observe/dist/adapters/mongo.adapter';
// import { SequelizeAdapter } from '@owujib/express-observe/dist/adapters/sequelize.adapter';
// import { TypeORMAdapter } from '@owujib/express-observe/dist/adapters/typeorm.adapter';
// import { PrismaAdapter } from '@owujib/express-observe/dist/adapters/prisma.adapter';
// import { RestAdapter } from '@owujib/express-observe/dist/adapters/rest.adapter';
import { ObservabilitySDK } from '../../sdk/dist';
import { MongoAdapter } from '../../sdk/dist/adapters/mongo.adapter';
import { SequelizeAdapter } from '../../sdk/dist/adapters/sequelize.adapter';
import { TypeORMAdapter } from '../../sdk/dist/adapters/typeorm.adapter';
import { PrismaAdapter } from '../../sdk/dist/adapters/prisma.adapter';
import { RestAdapter } from '../../sdk/dist/adapters/rest.adapter';

/* DB imports - host app owns connections & models */
import { connectMongoose } from './db/mongoose';
import { Log as MongooseLog } from './model/mongoose.Log';
import { createSequelize } from './db/sequelize';
import { defineLogModel } from './model/sequelize.Log';
import { createTypeORMDataSource } from './db/typeorm';
import { LogEntity } from './model/typeorm.Log';
import { PrismaClient } from '@prisma/client';
// import { mountObservabilityDashboard } from '@owujib/express-observe/dist/dashboard';
import { mountObservabilityDashboard } from '../../sdk/dist/dashboard';
import 'dotenv/config';

const PORT = process.env.PORT || 5500;
const ADAPTER = process.env.OBS_ADAPTER || 'mongo'; // "mongo" | "sequelize" | "typeorm" | "prisma" | "rest"

async function main() {
 const app = express();
 app.use(express.json());

 let adapter: any;

 if (ADAPTER === 'mongo') {
  const mongoose = await connectMongoose('mongodb://root:rootpassword@localhost:27019/admin');
  adapter = new MongoAdapter(MongooseLog);
 } else if (ADAPTER === 'sequelize') {
  const sequelize = createSequelize('mysql://app_user:app_password@localhost:3305/app_db');
  // const sequelize = createSequelize('postgres://app_user:app_password@localhost:3305/app_db');
  const LogModel = defineLogModel(sequelize);
  // await sequelize.sync();
  adapter = new SequelizeAdapter(LogModel);
 } else if (ADAPTER === 'typeorm') {
  const ds = await createTypeORMDataSource();
  const repo = ds.getRepository(LogEntity);
  adapter = new TypeORMAdapter(repo);
 } else if (ADAPTER === 'prisma') {
  const prisma = new PrismaClient();
  await prisma.$connect();
  adapter = new PrismaAdapter(prisma);
 } else if (ADAPTER === 'rest') {
  const endpoint = process.env.REST_ENDPOINT || 'http://localhost:6000';
  adapter = new RestAdapter(endpoint, process.env.REST_API_KEY);
  console.log('Using REST adapter ->', endpoint);
 } else {
  throw new Error('Unknown adapter: ' + ADAPTER);
 }

 // create sdk and attach its middleware to host express app
 const sdk = new ObservabilitySDK({
  appName: process.env.APP_NAME || 'example-host',
  adapter,
  ignoreRoutes: ['/health', '/observability/api/logs', '/observability'],
 });

 app.use(sdk.middleware());

 mountObservabilityDashboard(app, adapter);

 //  app.use('/observability/api', createObservabilityRoutes(adapter));

 app.get('/health', (_req, res) => res.json({ ok: true }));

 // sample app endpoints
 app.get('/', (req, res) => res.send('Hello from example host'));
 app.get('/error', () => {
  throw new Error('example error');
 });

 app.use((req, res, next) =>
  res.status(404).json({
   message: 'Could not find route',
  }),
 );

 app.use(sdk.errorHandler());

 app.listen(PORT, () => {
  console.log(`Example host listening on http://localhost:${PORT} (adapter=${ADAPTER})`);
 });
}

main().catch((err) => {
 console.error(err);
 process.exit(1);
});

//use custom
/**
import express from 'express';
import { fileURLToPath } from 'url';

export function createObservabilityRoutes(adapter: any) {
 const router = express.Router();

 router.get('/logs', async (req, res) => {
  try {
   const { appName, limit } = req.query;
   let logs;
   if (appName && adapter.getByAppName) logs = await adapter.getByAppName(String(appName), Number(limit) || 100);
   else if (adapter.getAll) logs = await adapter.getAll(Number(limit) || 100);
   else logs = [];
   res.json(logs);
  } catch (err: any) {
   res.status(500).json({ error: err.message });
  }
 });

 router.post('/logs', async (req, res) => {
  try {
   await adapter.save(req.body);
   res.status(201).json({ success: true });
  } catch (err: any) {
   res.status(500).json({ error: err.message });
  }
 });

 return router;
}
 */
