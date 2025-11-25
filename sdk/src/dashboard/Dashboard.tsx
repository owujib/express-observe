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

const Dashboard: React.FC<DashboardProps> = ({ logs }) => {
 const getStatusClasses = (code: number) => {
  if (!code) return 'bg-gray-500';
  if (code >= 200 && code < 300) return 'bg-green-500';
  if (code >= 300 && code < 400) return 'bg-blue-500';
  if (code >= 400 && code < 500) return 'bg-orange-500';
  return 'bg-red-500';
 };

 const getMethodClasses = (method: string = '') => {
  const m = method.toUpperCase();
  switch (m) {
   case 'GET':
    return 'bg-blue-500';
   case 'POST':
    return 'bg-green-500';
   case 'PUT':
    return 'bg-yellow-500';
   case 'PATCH':
    return 'bg-purple-500';
   case 'DELETE':
    return 'bg-red-500';
   case 'OPTIONS':
    return 'bg-teal-500';
   case 'HEAD':
    return 'bg-gray-500';
   default:
    return 'bg-gray-600';
  }
 };

 const getTypeClasses = (type: string = '') => {
  if (type === 'request') return 'bg-blue-500';
  if (type === 'error') return 'bg-red-500';
  return 'bg-gray-500';
 };

 const badgeBase = 'px-2 py-0.5 rounded-md text-white text-xs font-semibold inline-block';

 return (
  <div style={{ fontFamily: 'Arial, sans-serif', padding: '30px' }}>
   <h1>Observability Dashboard</h1>
   <p>Showing {logs.length} logs</p>
   <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '20px' }}>
    <thead>
     <tr>
      <th>App</th>
      <th>Type</th>
      <th>Method</th>
      <th>URL</th>
      <th>Status</th>
      <th>Duration</th>
      <th>Time</th>
      <th>Link</th>
     </tr>
    </thead>
    <tbody>
     {logs.map((l: any) => (
      <tr key={l.id || l._id || Math.random()} className="border-b hover:bg-gray-50">
       <td className="p-2">{l.appName}</td>

       <td className="p-2">
        <span className={`${badgeBase} ${getTypeClasses(l.type)} capitalize`}>{l.type || '-'}</span>
       </td>

       <td className="p-2">
        <span className={`${badgeBase} ${getMethodClasses(l.method)}`}>{l.method || '-'}</span>
       </td>

       <td className="p-2">{l.url}</td>

       <td className="p-2">
        <span className={`${badgeBase} ${getStatusClasses(l.statusCode)}`}>{l.statusCode ?? '-'}</span>
       </td>

       <td className="p-2">{l.duration ?? '-'}</td>

       <td className="p-2">{l.timestamp ? new Date(l.timestamp).toLocaleString() : '-'}</td>
       <td className="p-2">
        <a href={`/observability/${l.id}`}>View More</a>
       </td>
      </tr>
     ))}
    </tbody>
   </table>
  </div>
 );
};

export default Dashboard;
