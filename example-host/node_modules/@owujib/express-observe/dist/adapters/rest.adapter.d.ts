import { BaseAdapter } from '../base.adapter';
import type { LogEntry } from '../types';
export declare class RestAdapter extends BaseAdapter {
    private endpoint;
    private apiKey?;
    constructor(endpoint: string, apiKey?: string);
    save(log: LogEntry): Promise<void>;
}
//# sourceMappingURL=rest.adapter.d.ts.map