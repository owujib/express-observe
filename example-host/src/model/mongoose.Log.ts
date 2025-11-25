import mongoose from 'mongoose';

const LogSchema = new mongoose.Schema(
 {
  appName: String,
  type: String,
  method: String,
  url: String,
  statusCode: Number,
  duration: Number,
  timestamp: { type: Date, default: Date.now },
  request: mongoose.Schema.Types.Mixed,
  response: mongoose.Schema.Types.Mixed,
  message: String,
  stack: String,
 },
 { strict: false },
);

export const Log = mongoose.model('Log', LogSchema);
