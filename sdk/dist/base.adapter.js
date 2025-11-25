"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseAdapter = void 0;
class BaseAdapter {
    getByAppName(appName, options) {
        throw new Error('Method not implemented.');
    }
    getByRequestLogId(id) {
        throw new Error('getByRequestLogId method not implemented.');
    }
    async getAll(options) {
        throw new Error('getAll not implemented');
    }
}
exports.BaseAdapter = BaseAdapter;
//# sourceMappingURL=base.adapter.js.map