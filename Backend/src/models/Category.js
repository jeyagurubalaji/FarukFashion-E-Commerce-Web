import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, uppercase: true, trim: true },
    emoji: { type: String, default: '🛍️' },
    displayOrder: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

categorySchema.methods.toClientJSON = function toClientJSON() {
  const obj = this.toObject();
  return {
    ...obj,
    id: String(obj._id),
  };
};

export const Category = mongoose.model('Category', categorySchema);