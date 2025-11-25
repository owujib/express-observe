import { LogEntryProps } from './DashboardLogDetails';
import { LogEntry } from '../types';
interface DashboardRenderProps {
    logs: LogEntry[];
    page: number;
    total: number;
    pageSize: number;
    basePath?: string;
}
export declare function renderDashboard({ logs, page, total, pageSize, basePath }: DashboardRenderProps): string;
export declare function renderLogDetails({ log }: {
    log: LogEntryProps | null;
}): string;
export {};
//# sourceMappingURL=util.d.ts.map