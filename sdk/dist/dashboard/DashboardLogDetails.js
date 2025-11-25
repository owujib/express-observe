"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jsx_runtime_1 = require("react/jsx-runtime");
const DashboardLogDetails = ({ log }) => {
    const badgeBase = 'px-2 py-1 rounded text-white text-sm font-semibold';
    const getStatusClasses = (code) => {
        if (!code)
            return 'bg-gray-500';
        if (code >= 200 && code < 300)
            return 'bg-green-500';
        if (code >= 300 && code < 400)
            return 'bg-blue-500';
        if (code >= 400 && code < 500)
            return 'bg-orange-500';
        return 'bg-red-500';
    };
    const getMethodClasses = (method = '') => {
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
    const getTypeClasses = (type = '') => {
        if (type === 'request')
            return 'bg-blue-500';
        if (type === 'error')
            return 'bg-red-500';
        return 'bg-gray-500';
    };
    if (!log)
        return (0, jsx_runtime_1.jsx)("p", { className: "p-6", children: "Log not found." });
    return ((0, jsx_runtime_1.jsxs)("div", { className: "p-6 space-y-6 font-inter max-w-4xl mx-auto", children: [(0, jsx_runtime_1.jsx)("h1", { className: "text-3xl font-bold", children: "Log Details" }), (0, jsx_runtime_1.jsxs)("div", { className: "bg-white shadow rounded p-6 space-y-4", children: [(0, jsx_runtime_1.jsxs)("div", { className: "flex flex-wrap gap-4", children: [(0, jsx_runtime_1.jsx)("span", { className: `${badgeBase} ${getTypeClasses(log.type)}`, children: log.type }), (0, jsx_runtime_1.jsx)("span", { className: `${badgeBase} ${getMethodClasses(log.method)}`, children: log.method }), (0, jsx_runtime_1.jsx)("span", { className: `${badgeBase} ${getStatusClasses(log.statusCode)}`, children: log.statusCode })] }), (0, jsx_runtime_1.jsxs)("div", { className: "text-gray-800", children: [(0, jsx_runtime_1.jsxs)("p", { children: [(0, jsx_runtime_1.jsx)("strong", { children: "App:" }), " ", log.appName] }), (0, jsx_runtime_1.jsxs)("p", { children: [(0, jsx_runtime_1.jsx)("strong", { children: "URL:" }), " ", log.url] }), (0, jsx_runtime_1.jsxs)("p", { children: [(0, jsx_runtime_1.jsx)("strong", { children: "Duration:" }), " ", log.duration, " ms"] }), (0, jsx_runtime_1.jsxs)("p", { children: [(0, jsx_runtime_1.jsx)("strong", { children: "Timestamp:" }), " ", new Date(log.timestamp).toLocaleString()] }), log.message && ((0, jsx_runtime_1.jsxs)("p", { children: [(0, jsx_runtime_1.jsx)("strong", { children: "Message:" }), " ", log.message] }))] })] }), (0, jsx_runtime_1.jsxs)("section", { children: [(0, jsx_runtime_1.jsx)("h2", { className: "text-xl font-semibold mb-2", children: "Request" }), (0, jsx_runtime_1.jsx)("pre", { className: "bg-gray-900 text-gray-200 p-4 rounded overflow-x-auto text-sm", children: JSON.stringify(log.request, null, 2) })] }), (0, jsx_runtime_1.jsxs)("section", { children: [(0, jsx_runtime_1.jsx)("h2", { className: "text-xl font-semibold mb-2", children: "Response" }), (0, jsx_runtime_1.jsx)("pre", { className: "bg-gray-900 text-gray-200 p-4 rounded overflow-x-auto text-sm", children: JSON.stringify(log.response, null, 2) })] }), log.stack && ((0, jsx_runtime_1.jsxs)("section", { children: [(0, jsx_runtime_1.jsx)("h2", { className: "text-xl font-semibold mb-2", children: "Stack Trace" }), (0, jsx_runtime_1.jsx)("pre", { className: "bg-red-900 text-red-200 p-4 rounded overflow-x-auto text-sm whitespace-pre-wrap", children: log.stack })] }))] }));
};
exports.default = DashboardLogDetails;
//# sourceMappingURL=DashboardLogDetails.js.map