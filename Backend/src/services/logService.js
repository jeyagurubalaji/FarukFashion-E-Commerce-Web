import { LogEntry } from '../models/LogEntry.js';

export async function recordLog({ level = 'INFO', action, message, userId = null, meta = {} }) {
  try {
    return await LogEntry.create({ level, action, message, userId, meta });
  } catch (err) {
    console.error('Failed to write log entry:', err.message);
    return null;
  }
}
