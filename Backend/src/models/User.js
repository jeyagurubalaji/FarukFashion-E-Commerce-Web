import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, default: '', trim: true },
    fullName: { type: String, default: '', trim: true },
    firstName: { type: String, default: '', trim: true },
    lastName: { type: String, default: '', trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, default: '' },
    phone: { type: String, default: '' },
    preferredCategories: { type: [String], default: [] },
    role: { type: String, default: 'USER' },
    provider: { type: String, default: 'LOCAL' },
    avatar: { type: String, default: '' },
    address: { type: mongoose.Schema.Types.Mixed, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, strict: false }
);

userSchema.pre('validate', function ensureDisplayName() {
  if (!this.name || !String(this.name).trim()) {
    const combined = `${this.firstName || ''} ${this.lastName || ''}`.trim();
    this.name =
      (this.fullName && String(this.fullName).trim()) ||
      combined ||
      (this.email ? String(this.email).split('@')[0] : 'User');
  }
  if (!this.fullName) {
    this.fullName = this.name;
  }
});

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const obj = this.toObject();
  delete obj.password;
  obj.id = obj._id ? String(obj._id) : obj.id;
  if (!obj.name) {
    obj.name = obj.fullName || `${obj.firstName || ''} ${obj.lastName || ''}`.trim() || obj.email;
  }
  if (!obj.fullName) {
    obj.fullName = obj.name;
  }
  if (!obj.role) {
    obj.role = 'USER';
  }
  return obj;
};

export const User = mongoose.model('User', userSchema);
