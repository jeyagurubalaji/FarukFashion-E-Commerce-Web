import { LogEntry } from '../models/LogEntry.js';

export async function getLogs(_req, res, next) {
  try {
    const logs = await LogEntry.find().sort({ createdAt: -1 }).limit(200);
    return res.json(logs);
  } catch (err) {
    return next(err);
  }
}
