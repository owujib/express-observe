"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const jsx_runtime_1 = require("react/jsx-runtime");
const Dashboard = ({ logs }) => {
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
    const getTypeClasses = (type = '') => {
        if (type === 'request')
            return 'bg-blue-500';
        if (type === 'error')
            return 'bg-red-500';
        return 'bg-gray-500';
    };
    const badgeBase = 'px-2 py-0.5 rounded-md text-white text-xs font-semibold inline-block';
    return ((0, jsx_runtime_1.jsxs)("div", { style: { fontFamily: 'Arial, sans-serif', padding: '30px' }, children: [(0, jsx_runtime_1.jsx)("h1", { children: "Observability Dashboard" }), (0, jsx_runtime_1.jsxs)("p", { children: ["Showing ", logs.length, " logs"] }), (0, jsx_runtime_1.jsxs)("table", { style: { width: '100%', borderCollapse: 'collapse', marginTop: '20px' }, children: [(0, jsx_runtime_1.jsx)("thead", { children: (0, jsx_runtime_1.jsxs)("tr", { children: [(0, jsx_runtime_1.jsx)("th", { children: "App" }), (0, jsx_runtime_1.jsx)("th", { children: "Type" }), (0, jsx_runtime_1.jsx)("th", { children: "Method" }), (0, jsx_runtime_1.jsx)("th", { children: "URL" }), (0, jsx_runtime_1.jsx)("th", { children: "Status" }), (0, jsx_runtime_1.jsx)("th", { children: "Duration" }), (0, jsx_runtime_1.jsx)("th", { children: "Time" }), (0, jsx_runtime_1.jsx)("th", { children: "Link" })] }) }), (0, jsx_runtime_1.jsx)("tbody", { children: logs.map((l) => ((0, jsx_runtime_1.jsxs)("tr", { className: "border-b hover:bg-gray-50", children: [(0, jsx_runtime_1.jsx)("td", { className: "p-2", children: l.appName }), (0, jsx_runtime_1.jsx)("td", { className: "p-2", children: (0, jsx_runtime_1.jsx)("span", { className: `${badgeBase} ${getTypeClasses(l.type)} capitalize`, children: l.type || '-' }) }), (0, jsx_runtime_1.jsx)("td", { className: "p-2", children: (0, jsx_runtime_1.jsx)("span", { className: `${badgeBase} ${getMethodClasses(l.method)}`, children: l.method || '-' }) }), (0, jsx_runtime_1.jsx)("td", { className: "p-2", children: l.url }), (0, jsx_runtime_1.jsx)("td", { className: "p-2", children: (0, jsx_runtime_1.jsx)("span", { className: `${badgeBase} ${getStatusClasses(l.statusCode)}`, children: l.statusCode ?? '-' }) }), (0, jsx_runtime_1.jsx)("td", { className: "p-2", children: l.duration ?? '-' }), (0, jsx_runtime_1.jsx)("td", { className: "p-2", children: l.timestamp ? new Date(l.timestamp).toLocaleString() : '-' }), (0, jsx_runtime_1.jsx)("td", { className: "p-2", children: (0, jsx_runtime_1.jsx)("a", { href: `/observability/${l.id}`, children: "View More" }) })] }, l.id || l._id || Math.random()))) })] })] }));
};
exports.default = Dashboard;
//# sourceMappingURL=Dashboard.js.map