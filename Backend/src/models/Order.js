import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.Mixed },
    name: { type: String, default: '' },
    title: { type: String, default: '' },
    price: { type: Number, required: true, default: 0 },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    size: { type: String, default: '' },
    color: { type: String, default: '' },
    image: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, default: '' },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    customerName: { type: String, default: '' },
    customerEmail: { type: String, default: '' },
    customerPhone: { type: String, default: '' },
    items: { type: [orderItemSchema], default: [] },
    shippingAddress: { type: mongoose.Schema.Types.Mixed, default: {} },
    paymentMethod: { type: String, default: 'COD' },
    paymentStatus: { type: String, default: 'PENDING' },
    status: { type: String, default: 'PENDING' },
    orderStatus: { type: String, default: 'PENDING' },
    notes: { type: String, default: '' },
    trackingNumber: { type: String, default: '' },
    courierName: { type: String, default: '' },
    subtotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    shippingFee: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true, default: 0 },
    razorpayOrderId: { type: String, default: '' },
    razorpayPaymentId: { type: String, default: '' },
    razorpaySignature: { type: String, default: '' },
  },
  { timestamps: true, strict: false }
);

orderSchema.pre('validate', function syncOrderFields() {
  const resolvedStatus = this.status || this.orderStatus || 'PENDING';
  this.status = resolvedStatus;
  this.orderStatus = resolvedStatus;

  if (!this.orderNumber) {
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const suffix = String(Date.now()).slice(-4);
    this.orderNumber = `FF-${ymd}-${suffix}`;
  }
});

orderSchema.methods.toClientJSON = function toClientJSON(populatedUser) {
  const obj = this.toObject();
  const u = populatedUser || (typeof obj.user === 'object' && obj.user !== null ? obj.user : null);
  const addr = typeof obj.shippingAddress === 'object' && obj.shippingAddress !== null ? obj.shippingAddress : {};
  const statusVal = obj.status || obj.orderStatus || 'PENDING';
  return {
    ...obj,
    id: obj._id ? String(obj._id) : obj.id,
    orderNumber: obj.orderNumber || `FF-${String(obj._id || '').slice(-6).toUpperCase()}`,
    customerName:
      obj.customerName ||
      u?.fullName ||
      u?.name ||
      addr.fullName ||
      addr.name ||
      u?.email ||
      'Customer',
    customerEmail: obj.customerEmail || u?.email || addr.email || '',
    customerPhone: obj.customerPhone || u?.phone || addr.phone || '',
    status: statusVal,
    orderStatus: statusVal,
    paymentStatus: obj.paymentStatus || 'PENDING',
    paymentMethod: obj.paymentMethod || 'COD',
    totalAmount: Number(obj.totalAmount ?? obj.total ?? 0),
    items: Array.isArray(obj.items) ? obj.items : [],
  };
};

export const Order = mongoose.model('Order', orderSchema);