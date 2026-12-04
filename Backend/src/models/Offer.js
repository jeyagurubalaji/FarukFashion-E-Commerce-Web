import mongoose from 'mongoose';

const offerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    code: { type: String, uppercase: true, trim: true, default: '' },
    couponCode: { type: String, uppercase: true, trim: true, default: '' },
    description: { type: String, default: '' },
    type: { type: String, default: 'PERCENTAGE' },
    value: { type: Number, default: 0 },
    discountPercent: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    minOrderValue: { type: Number, default: 0 },
    minOrderAmount: { type: Number, default: 0 },
    bannerImage: { type: String, default: '' },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    displayOrder: { type: Number, default: 0 },
    showOnHomeBanner: { type: Boolean, default: true },
    showOnHome: { type: Boolean, default: true },
    onHome: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, strict: false }
);

offerSchema.methods.toClientJSON = function toClientJSON() {
  const obj = this.toObject();
  obj.id = obj._id ? String(obj._id) : obj.id;
  obj.active = obj.active !== false;
  const showBanner =
    obj.showOnHomeBanner !== undefined
      ? !!obj.showOnHomeBanner
      : obj.showOnHome !== undefined
      ? !!obj.showOnHome
      : obj.onHome !== false;
  obj.showOnHomeBanner = showBanner;
  obj.showOnHome = showBanner;
  obj.onHome = showBanner;
  obj.endDate = obj.endDate || obj.expiresAt || null;
  obj.expiresAt = obj.expiresAt || obj.endDate || null;
  obj.minOrderValue = obj.minOrderValue ?? obj.minOrderAmount ?? 0;
  obj.couponCode = obj.couponCode || obj.code || '';
  obj.displayOrder = obj.displayOrder ?? 0;
  return obj;
};

export const Offer = mongoose.model('Offer', offerSchema);