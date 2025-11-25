import React from 'react';
export interface LogEntryProps {
    id: string | number;
    appName?: string;
    type?: 'request' | 'error' | string;
    method?: string;
    url?: string;
    statusCode?: number;
    duration?: number;
    timestamp?: string | Date;
    request?: Record<string, any> | null;
    response?: Record<string, any> | null;
    message?: string | null;
    stack?: string | null;
}
declare const DashboardLogDetails: React.FC<{
    log: LogEntryProps | null;
}>;
export default DashboardLogDetails;
//# sourceMappingURL=DashboardLogDetails.d.ts.map