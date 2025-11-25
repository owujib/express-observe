"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Log = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const LogSchema = new mongoose_1.default.Schema({
    appName: String,
    type: String,
    method: String,
    url: String,
    statusCode: Number,
    duration: Number,
    timestamp: { type: Date, default: Date.now },
    request: mongoose_1.default.Schema.Types.Mixed,
    response: mongoose_1.default.Schema.Types.Mixed,
    message: String,
    stack: String,
}, { strict: false });
exports.Log = mongoose_1.default.model('Log', LogSchema);
