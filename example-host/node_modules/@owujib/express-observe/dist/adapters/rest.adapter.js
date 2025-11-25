"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RestAdapter = void 0;
const base_adapter_1 = require("../base.adapter");
class RestAdapter extends base_adapter_1.BaseAdapter {
    endpoint;
    apiKey;
    constructor(endpoint, apiKey) {
        super();
        this.endpoint = endpoint.replace(/\/+$/, '');
        this.apiKey = apiKey;
    }
    async save(log) {
        const headers = { 'Content-Type': 'application/json' };
        if (this.apiKey)
            headers['x-api-key'] = this.apiKey;
        // Note: in Node 18+ fetch is available; use global fetch or node-fetch polyfill
        await fetch(`${this.endpoint}/api/logs`, {
            method: 'POST',
            headers,
            body: JSON.stringify(log),
        });
    }
}
exports.RestAdapter = RestAdapter;
//# sourceMappingURL=rest.adapter.js.map