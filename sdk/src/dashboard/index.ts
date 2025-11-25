import { Application, Request, Response } from 'express';
import { renderDashboard, renderLogDetails } from './util';
import { BaseAdapter } from '../base.adapter';
import { LogEntryProps } from './DashboardLogDetails';

require('reflect-metadata');
const express = require('express');
const path = require('path');

function mountObservabilityDashboard(app: Application, adapter: BaseAdapter) {
 const router = express.Router();

 router.get('/api/logs', async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const pageSize = Number(req.query.pageSize) || 50;

  const logs = await adapter.getAll({ page, pageSize });
  res.json(logs);
 });

 router.get('/api/logs/:id', async (req: Request, res: Response) => {
  const logs = await adapter.getByRequestLogId(req.params?.id!);
  res.json(logs);
 });

 router.get('/', async (req: Request, res: Response) => {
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

 router.get('/:id', async (req: Request, res: Response) => {
  const log = await adapter.getByRequestLogId(req.params?.id!);

  const html = renderLogDetails({
   log: log as LogEntryProps,
  });
  res.send(html);
 });

 app.use('/observability', router);
}

module.exports = { mountObservabilityDashboard };
