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
const DashboardLogDetails: React.FC<{ log: LogEntryProps | null }> = ({ log }) => {
 const badgeBase = 'px-2 py-1 rounded text-white text-sm font-semibold';

 const getStatusClasses = (code: number) => {
  if (!code) return 'bg-gray-500';
  if (code >= 200 && code < 300) return 'bg-green-500';
  if (code >= 300 && code < 400) return 'bg-blue-500';
  if (code >= 400 && code < 500) return 'bg-orange-500';
  return 'bg-red-500';
 };

 const getMethodClasses = (method: string = '') => {
  switch (method.toUpperCase()) {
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
   default:
    return 'bg-gray-600';
  }
 };

 const getTypeClasses = (type: string = '') => {
  if (type === 'request') return 'bg-blue-500';
  if (type === 'error') return 'bg-red-500';
  return 'bg-gray-500';
 };

 if (!log) return <p className="p-6">Log not found.</p>;
 return (
  <div className="p-6 space-y-6 font-inter max-w-4xl mx-auto">
   <h1 className="text-3xl font-bold">Log Details</h1>

   <div className="bg-white shadow rounded p-6 space-y-4">
    <div className="flex flex-wrap gap-4">
     <span className={`${badgeBase} ${getTypeClasses(log.type)}`}>{log.type}</span>

     <span className={`${badgeBase} ${getMethodClasses(log.method)}`}>{log.method}</span>

     <span className={`${badgeBase} ${getStatusClasses(log.statusCode!)}`}>{log.statusCode}</span>
    </div>

    <div className="text-gray-800">
     <p>
      <strong>App:</strong> {log.appName}
     </p>
     <p>
      <strong>URL:</strong> {log.url}
     </p>
     <p>
      <strong>Duration:</strong> {log.duration} ms
     </p>
     <p>
      <strong>Timestamp:</strong> {new Date(log.timestamp!).toLocaleString()}
     </p>
     {log.message && (
      <p>
       <strong>Message:</strong> {log.message}
      </p>
     )}
    </div>
   </div>

   <section>
    <h2 className="text-xl font-semibold mb-2">Request</h2>
    <pre className="bg-gray-900 text-gray-200 p-4 rounded overflow-x-auto text-sm">{JSON.stringify(log.request, null, 2)}</pre>
   </section>

   <section>
    <h2 className="text-xl font-semibold mb-2">Response</h2>
    <pre className="bg-gray-900 text-gray-200 p-4 rounded overflow-x-auto text-sm">{JSON.stringify(log.response, null, 2)}</pre>
   </section>

   {log.stack && (
    <section>
     <h2 className="text-xl font-semibold mb-2">Stack Trace</h2>
     <pre className="bg-red-900 text-red-200 p-4 rounded overflow-x-auto text-sm whitespace-pre-wrap">{log.stack}</pre>
    </section>
   )}
  </div>
 );
};

export default DashboardLogDetails;
