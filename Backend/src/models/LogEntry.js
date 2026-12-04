import mongoose from 'mongoose';

const logEntrySchema = new mongoose.Schema(
  {
    level: { type: String, default: 'INFO' },
    action: { type: String, required: true },
    message: { type: String, required: true },
    userId: { type: String, default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const LogEntry = mongoose.model('LogEntry', logEntrySchema);
