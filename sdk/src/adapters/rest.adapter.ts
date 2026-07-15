import { BaseAdapter } from '../base.adapter';
import type { LogEntry, LogFilter, PaginatedResult, PaginationOptions } from '../types';

export interface RestAdapterOptions {
  apiKey?: string;
  /** Retries per request on network/5xx failure. Default 2. */
  maxRetries?: number;
  /** Base backoff in ms, doubled per retry. Default 250. */
  retryBackoffMs?: number;
}

/**
 * Ships events to a central collector service over HTTP — the adapter to
 * use in microservices, with one collector owning storage and the dashboard.
 * The collector is any Express app running this SDK with a DB adapter and
 * `mountObservabilityDashboard` (its /observability/api/logs endpoints).
 */
export class RestAdapter extends BaseAdapter {
  private endpoint: string;
  private apiKey: string | undefined;
  private maxRetries: number;
  private retryBackoffMs: number;

  constructor(endpoint: string, apiKeyOrOptions?: string | RestAdapterOptions) {
    super();
    this.endpoint = endpoint.replace(/\/+$/, '');
    const options = typeof apiKeyOrOptions === 'string' ? { apiKey: apiKeyOrOptions } : (apiKeyOrOptions ?? {});
    this.apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.retryBackoffMs = options.retryBackoffMs ?? 250;
  }

  async save(log: LogEntry): Promise<void> {
    await this.request('POST', '/api/logs', log);
  }

  override async saveMany(logs: LogEntry[]): Promise<void> {
    await this.request('POST', '/api/logs/batch', logs);
  }

  override async getAll(options: PaginationOptions = {}): Promise<PaginatedResult<LogEntry>> {
    return this.getFiltered(options);
  }

  override async getFiltered(filter: LogFilter): Promise<PaginatedResult<LogEntry>> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filter)) {
      if (value === undefined || value === null) continue;
      params.set(key, value instanceof Date ? value.toISOString() : String(value));
    }
    return this.request('GET', `/api/logs?${params.toString()}`);
  }

  override async getByRequestLogId(id: string | number): Promise<LogEntry | null> {
    return this.request('GET', `/api/logs/${encodeURIComponent(String(id))}`);
  }

  private async request(method: string, path: string, body?: unknown): Promise<any> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.apiKey) headers['x-api-key'] = this.apiKey;

    let lastError: unknown;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const res = await fetch(`${this.endpoint}${path}`, {
          method,
          headers,
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        if (res.status >= 500) throw new Error(`collector responded ${res.status}`);
        if (!res.ok) return null;
        const text = await res.text();
        return text ? JSON.parse(text) : undefined;
      } catch (err) {
        lastError = err;
        if (attempt < this.maxRetries) {
          await new Promise((r) => setTimeout(r, this.retryBackoffMs * 2 ** attempt));
        }
      }
    }
    throw lastError;
  }
}
