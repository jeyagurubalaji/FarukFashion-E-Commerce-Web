import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true },
    title: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    shortDescription: { type: String, default: '' },
    price: { type: Number, default: 0, min: 0 },
    discountPrice: { type: Number, default: null },
    discountPercent: { type: Number, default: null },
    gstPercent: { type: Number, default: 18 },
    category: { type: String, default: 'HANDBAGS', trim: true },
    subCategory: { type: String, default: '' },
    brand: { type: String, default: 'FarukFashion' },
    targetAudience: { type: String, default: 'Unisex' },
    sizes: { type: [String], default: [] },
    colors: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    mainImage: { type: String, default: '' },
    image: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    images: { type: [String], default: [] },
    stockQuantity: { type: Number, default: 0, min: 0 },
    stock: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 5 },
    featured: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true, strict: false }
);

productSchema.pre('validate', function syncProductNames() {
  const resolved = (this.name && String(this.name).trim()) || (this.title && String(this.title).trim()) || 'Product';
  this.name = resolved;
  this.title = resolved;

  const resolvedStock =
    this.stockQuantity !== undefined && this.stockQuantity !== null
      ? Number(this.stockQuantity)
      : this.stock !== undefined && this.stock !== null
      ? Number(this.stock)
      : 0;
  this.stockQuantity = resolvedStock;
  this.stock = resolvedStock;

  const primary = this.mainImage || this.image || this.imageUrl || (Array.isArray(this.images) && this.images[0]) || '';
  if (primary) {
    this.mainImage = primary;
    this.image = primary;
    this.imageUrl = primary;
    if (!Array.isArray(this.images) || this.images.length === 0) {
      this.images = [primary];
    }
  }
});

productSchema.methods.toClientJSON = function toClientJSON() {
  const obj = this.toObject();
  obj.id = obj._id ? String(obj._id) : obj.id;
  obj.name = obj.name || obj.title || 'Product';
  obj.title = obj.title || obj.name;
  const stockVal =
    obj.stockQuantity !== undefined && obj.stockQuantity !== null
      ? Number(obj.stockQuantity)
      : obj.stock !== undefined && obj.stock !== null
      ? Number(obj.stock)
      : 0;
  obj.stockQuantity = stockVal;
  obj.stock = stockVal;
  obj.lowStockThreshold = obj.lowStockThreshold ?? 5;
  const primaryImg = obj.mainImage || obj.image || obj.imageUrl || (Array.isArray(obj.images) && obj.images[0]) || '';
  obj.mainImage = primaryImg;
  obj.image = primaryImg;
  obj.imageUrl = primaryImg;
  obj.images = Array.isArray(obj.images) && obj.images.length ? obj.images : primaryImg ? [primaryImg] : [];
  obj.colors = Array.isArray(obj.colors) ? obj.colors : [];
  obj.sizes = Array.isArray(obj.sizes) ? obj.sizes : [];
  obj.tags = Array.isArray(obj.tags) ? obj.tags : [];
  obj.active = obj.active !== false;
  return obj;
};

export const Product = mongoose.model('Product', productSchema);