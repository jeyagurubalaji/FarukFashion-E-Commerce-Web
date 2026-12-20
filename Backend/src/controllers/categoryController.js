import { Category } from '../models/Category.js';

const DEFAULT_CATEGORIES = [
  { name: 'Handbags', slug: 'HANDBAGS', emoji: '👜', displayOrder: 1 },
  { name: 'Trolley Bags', slug: 'TROLLEY_BAGS', emoji: '🧳', displayOrder: 2 },
  { name: 'School Bags', slug: 'SCHOOL_BAGS', emoji: '🎒', displayOrder: 3 },
  { name: 'College Bags', slug: 'COLLEGE_BAGS', emoji: '📚', displayOrder: 4 },
  { name: 'Kids Bags', slug: 'KIDS_BAGS', emoji: '🦄', displayOrder: 5 },
  { name: 'Office Bags', slug: 'OFFICE_BAGS', emoji: '💼', displayOrder: 6 },
  { name: 'Purse', slug: 'PURSE', emoji: '👛', displayOrder: 7 },
  { name: 'Travelling Kit', slug: 'TRAVELLING_KIT', emoji: '✈️', displayOrder: 8 },
  { name: 'Laptop Bags', slug: 'LAPTOP_BAGS', emoji: '💻', displayOrder: 9 },
  { name: 'Other', slug: 'OTHER', emoji: '🛍️', displayOrder: 10 },
];

function toSlug(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export async function ensureDefaultCategories() {
  const count = await Category.countDocuments();
  if (count === 0) {
    await Category.insertMany(DEFAULT_CATEGORIES);
  }
}

export async function getPublicCategories(_req, res, next) {
  try {
    await ensureDefaultCategories();
    const docs = await Category.find({ active: { $ne: false } }).sort({ displayOrder: 1, name: 1 });
    return res.json(docs.map((c) => c.toClientJSON()));
  } catch (err) {
    return next(err);
  }
}

export async function getAdminCategories(_req, res, next) {
  try {
    await ensureDefaultCategories();
    const docs = await Category.find({}).sort({ displayOrder: 1, name: 1 });
    return res.json(docs.map((c) => c.toClientJSON()));
  } catch (err) {
    return next(err);
  }
}

export async function createCategory(req, res, next) {
  try {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    if (!name) {
      return res.status(400).json({ message: 'Category name is required' });
    }
    const slug = toSlug(body.slug || name);
    if (!slug) {
      return res.status(400).json({ message: 'Valid category slug is required' });
    }
    const existing = await Category.findOne({ slug }).lean();
    if (existing) {
      return res.status(409).json({ message: 'Category already exists' });
    }

    const created = await Category.create({
      name,
      slug,
      emoji: body.emoji || '🛍️',
      displayOrder: Number(body.displayOrder ?? 0) || 0,
      active: body.active !== false,
    });
    return res.status(201).json(created.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const body = { ...(req.body || {}) };
    const updates = {};
    if (body.name !== undefined) updates.name = String(body.name).trim();
    if (body.slug !== undefined || body.name !== undefined) {
      updates.slug = toSlug(body.slug || body.name);
    }
    if (body.emoji !== undefined) updates.emoji = body.emoji || '🛍️';
    if (body.displayOrder !== undefined) updates.displayOrder = Number(body.displayOrder) || 0;
    if (body.active !== undefined) updates.active = !!body.active;

    const updated = await Category.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!updated) {
      return res.status(404).json({ message: 'Category not found' });
    }
    return res.json(updated.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const deleted = await Category.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Category not found' });
    }
    return res.json({ message: 'Category deleted', deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
}