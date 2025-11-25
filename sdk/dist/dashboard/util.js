"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderDashboard = renderDashboard;
exports.renderLogDetails = renderLogDetails;
const jsx_runtime_1 = require("react/jsx-runtime");
const server_1 = require("react-dom/server");
const Dashboard_1 = __importDefault(require("./Dashboard"));
const DashboardLogDetails_1 = __importDefault(require("./DashboardLogDetails"));
function renderDashboard({ logs, page, total, pageSize, basePath = '/observability' }) {
    const totalPages = Math.ceil(total / pageSize);
    const html = (0, server_1.renderToString)((0, jsx_runtime_1.jsx)(Dashboard_1.default, { logs: logs.map((log) => log) }));
    const prevPageLink = page > 1
        ? `<a class="text-body bg-neutral-secondary-medium border border-default-medium hover:bg-neutral-tertiary-medium hover:text-heading shadow-xs font-medium leading-5 rounded-base text-sm px-3 py-2 focus:outline-none rounded-md" href="${basePath}?page=${page - 1}&pageSize=${pageSize}">Prev</a>`
        : '';
    const nextPageLink = page < totalPages
        ? `<a class="text-body bg-neutral-secondary-medium border border-default-medium hover:bg-neutral-tertiary-medium hover:text-heading shadow-xs font-medium leading-5 rounded-base text-sm px-3 py-2 focus:outline-none rounded-md" href="${basePath}?page=${page + 1}&pageSize=${pageSize}">Next</a>`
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
function renderLogDetails({ log }) {
    const html = (0, server_1.renderToString)((0, jsx_runtime_1.jsx)(DashboardLogDetails_1.default, { log: log }));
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
//# sourceMappingURL=util.js.map