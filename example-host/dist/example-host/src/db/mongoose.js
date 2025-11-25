"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectMongoose = connectMongoose;
const mongoose_1 = __importDefault(require("mongoose"));
async function connectMongoose(uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27019/observability_demo') {
    await mongoose_1.default.connect(uri);
    return mongoose_1.default;
}
