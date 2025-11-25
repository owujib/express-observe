import { BaseAdapter } from '../base.adapter';
import type { LogEntry } from '../types';

export class RestAdapter extends BaseAdapter {
 private endpoint: string;
 private apiKey?: string;

 constructor(endpoint: string, apiKey?: string) {
  super();
  this.endpoint = endpoint.replace(/\/+$/, '');
  this.apiKey = apiKey!;
 }

 async save(log: LogEntry): Promise<void> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (this.apiKey) headers['x-api-key'] = this.apiKey;
  // Note: in Node 18+ fetch is available; use global fetch or node-fetch polyfill
  await fetch(`${this.endpoint}/api/logs`, {
   method: 'POST',
   headers,
   body: JSON.stringify(log),
  });
 }
}
