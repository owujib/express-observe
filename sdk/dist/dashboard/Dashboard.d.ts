import React from 'react';
export interface DashboardLog {
    appName: string;
    type: string;
    method: string;
    url: string;
    statusCode: number;
    duration: number;
    timestamp: Date;
}
interface DashboardProps {
    logs: DashboardLog[];
}
declare const Dashboard: React.FC<DashboardProps>;
export default Dashboard;
//# sourceMappingURL=Dashboard.d.ts.map