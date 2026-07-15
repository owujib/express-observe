import type { LogEntry, StorageAdapter } from './types';

export interface EventBufferOptions {
  flushIntervalMs?: number;
  maxBufferSize?: number;
  onError?: (err: unknown) => void;
}

/**
 * Batches events in memory and flushes them to the adapter on an interval,
 * so the host app never pays a storage write on the request hot path.
 * On overflow the oldest events are dropped — losing telemetry is always
 * preferable to taking the host app down.
 */
export class EventBuffer {
  private queue: LogEntry[] = [];
  private timer: NodeJS.Timeout | null = null;
  private flushing = false;

  private readonly adapter: StorageAdapter;
  private readonly flushIntervalMs: number;
  private readonly maxBufferSize: number;
  private readonly onError: (err: unknown) => void;

  constructor(adapter: StorageAdapter, options: EventBufferOptions = {}) {
    this.adapter = adapter;
    this.flushIntervalMs = options.flushIntervalMs ?? 2000;
    this.maxBufferSize = options.maxBufferSize ?? 1000;
    this.onError = options.onError ?? (() => {});
  }

  push(event: LogEntry): void {
    this.queue.push(event);
    if (this.queue.length > this.maxBufferSize) {
      this.queue.splice(0, this.queue.length - this.maxBufferSize);
    }
    if (!this.timer) {
      this.timer = setInterval(() => void this.flush(), this.flushIntervalMs);
      // don't keep the process alive just to flush telemetry
      this.timer.unref?.();
    }
  }

  async flush(): Promise<void> {
    if (this.flushing || this.queue.length === 0) return;
    this.flushing = true;
    const batch = this.queue;
    this.queue = [];
    try {
      if (this.adapter.saveMany) {
        await this.adapter.saveMany(batch);
      } else {
        for (const event of batch) await this.adapter.save(event);
      }
    } catch (err) {
      this.onError(err);
    } finally {
      this.flushing = false;
    }
  }

  async shutdown(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    await this.flush();
  }
}
