import React from 'react';
import { renderToString } from 'react-dom/server';
import Dashboard, { DashboardLog } from './Dashboard';
import DashboardLogDetails, { LogEntryProps } from './DashboardLogDetails';
import { LogEntry } from '../types';

interface DashboardRenderProps {
 logs: LogEntry[];
 page: number;
 total: number;
 pageSize: number;
 basePath?: string;
}

export function renderDashboard({ logs, page, total, pageSize, basePath = '/observability' }: DashboardRenderProps) {
 const totalPages = Math.ceil(total / pageSize);

 const html = renderToString(<Dashboard logs={logs.map((log) => log as DashboardLog)} />);

 const prevPageLink =
  page > 1
   ? `<a class="text-body bg-neutral-secondary-medium border border-default-medium hover:bg-neutral-tertiary-medium hover:text-heading shadow-xs font-medium leading-5 rounded-base text-sm px-3 py-2 focus:outline-none rounded-md" href="${basePath}?page=${
      page - 1
     }&pageSize=${pageSize}">Prev</a>`
   : '';
 const nextPageLink =
  page < totalPages
   ? `<a class="text-body bg-neutral-secondary-medium border border-default-medium hover:bg-neutral-tertiary-medium hover:text-heading shadow-xs font-medium leading-5 rounded-base text-sm px-3 py-2 focus:outline-none rounded-md" href="${basePath}?page=${
      page + 1
     }&pageSize=${pageSize}">Next</a>`
   : '';

 return `
    <!DOCTYPE html>
    <html>
    
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
        <title>Observability Dashboard</title>
        <style>
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { padding: 8px; border-bottom: 1px solid #ddd; }
          th { text-align: left; }
          .pagination { margin-top: 20px; }
          .pagination a { margin: 0 5px; text-decoration: none; }
        </style>
      </head>
      <body class="container mx-auto">
        ${html}
        <div class="pagination ">
          <div class="flex items-center justify-end">
            ${prevPageLink} ${nextPageLink}
          </div>
        </div>
      </body>
    </html>
  `;
}

export function renderLogDetails({ log }: { log: LogEntryProps | null }) {
 const html = renderToString(<DashboardLogDetails log={log} />);

 return `
    <!DOCTYPE html>
    <html>
    
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
        <title>Observability Dashboard</title>
        <style>
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { padding: 8px; border-bottom: 1px solid #ddd; }
          th { text-align: left; }
          .pagination { margin-top: 20px; }
          .pagination a { margin: 0 5px; text-decoration: none; }
        </style>
      </head>
      <body class="container mx-auto">
        ${html}
      </body>
    </html>
  `;
}
