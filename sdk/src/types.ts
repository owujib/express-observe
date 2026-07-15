export type LogType = 'request' | 'error' | 'query' | 'job' | 'schedule' | 'log' | 'metric';

export type LogStatus = 'ok' | 'error';

export interface LogEntry {
  id?: string | number;
  /** Correlates every event that happened during one request/job across services. */
  traceId?: string;
  /** The event this one happened inside of (e.g. a query inside a request). */
  parentId?: string;
  appName?: string;
  type?: LogType;
  /** Human-readable name: "GET /users/:id", "send-welcome-email", "hourly-cleanup". */
  name?: string;
  status?: LogStatus;
  method?: string;
  url?: string;
  statusCode?: number;
  duration?: number;
  timestamp?: Date;
  request?: any;
  response?: any;
  message?: string;
  stack?: string;
  /** Type-specific payload (job attempt count, query text, cron expression, ...). */
  attributes?: Record<string, unknown>;
}

export interface PaginationOptions {
  page?: number;
  pageSize?: number;
}

export interface LogFilter extends PaginationOptions {
  appName?: string;
  type?: LogType;
  method?: string;
  /** 2, 3, 4 or 5 — matches the status code class (2xx, 3xx, ...). */
  statusClass?: number;
  /** Substring match against url/name/message. */
  search?: string;
  from?: Date;
  to?: Date;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface StorageAdapter {
  save(log: LogEntry): Promise<void>;

  /** Batch write. Adapters should override with a native bulk insert when available. */
  saveMany?(logs: LogEntry[]): Promise<void>;

  getAll(options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;

  getByAppName(appName: string, options?: PaginationOptions): Promise<PaginatedResult<LogEntry>>;

  /** Filtered query used by the dashboard. Falls back to getAll when not implemented. */
  getFiltered?(filter: LogFilter): Promise<PaginatedResult<LogEntry>>;

  getByRequestLogId?(id: string | number): Promise<LogEntry | null>;

  /** Delete events older than the given date. Used by the retention sweeper. */
  deleteOlderThan?(cutoff: Date): Promise<void>;
}
