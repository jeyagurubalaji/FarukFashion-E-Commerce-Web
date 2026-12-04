import mongoose from 'mongoose';
import { Product } from '../models/Product.js';

function paginateList(items, query = {}) {
  const page = Math.max(0, Number(query.page ?? 0) || 0);
  const size = Math.max(1, Math.min(200, Number(query.size ?? 15) || 15));
  const totalElements = items.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / size));
  const start = page * size;
  const content = items.slice(start, start + size);

  return {
    content,
    totalElements,
    totalPages,
    number: page,
    size,
    first: page === 0,
    last: page >= totalPages - 1,
  };
}

export async function getProducts(req, res, next) {
  try {
    const { category, search, q, featured, minPrice, maxPrice, sort, includeInactive, page, size } = req.query;
    const filter = includeInactive === 'true' ? {} : { active: { $ne: false } };

    if (category && category !== 'ALL') {
      const normalizedCat = String(category).trim().replace(/\s+/g, '_');
      filter.category = new RegExp(`^${normalizedCat.replace(/_/g, '[_\\s]')}$`, 'i');
    }
    if (featured === 'true') {
      filter.featured = true;
    }
    const term = search || q;
    if (term) {
      const regex = new RegExp(String(term), 'i');
      filter.$or = [
        { title: regex },
        { name: regex },
        { description: regex },
        { shortDescription: regex },
        { brand: regex },
        { category: regex },
        { tags: regex },
      ];
    }
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'price_asc') sortOption = { price: 1 };
    if (sort === 'price_desc') sortOption = { price: -1 };

    const docs = await Product.find(filter).sort(sortOption);
    const items = docs.map((p) => p.toClientJSON());

    if (page !== undefined || size !== undefined) {
      return res.json(paginateList(items, req.query));
    }
    return res.json(items);
  } catch (err) {
    return next(err);
  }
}

export async function getFeaturedProducts(req, res, next) {
  try {
    const limit = Math.max(1, Math.min(50, Number(req.query.size || req.query.limit || 8) || 8));
    let docs = await Product.find({ active: { $ne: false }, featured: true }).sort({ createdAt: -1 }).limit(limit);
    if (docs.length === 0) {
      docs = await Product.find({ active: { $ne: false } }).sort({ createdAt: -1 }).limit(limit);
    }
    const items = docs.map((p) => p.toClientJSON());
    if (req.query.page !== undefined) {
      return res.json(paginateList(items, req.query));
    }
    return res.json(items);
  } catch (err) {
    return next(err);
  }
}

export async function getProductsByCategory(req, res, next) {
  try {
    const rawCat = String(req.params.category || '').trim().replace(/_/g, '[_\\s]');
    const docs = await Product.find({
      active: { $ne: false },
      category: new RegExp(`^${rawCat}$`, 'i'),
    }).sort({ createdAt: -1 });
    const items = docs.map((p) => p.toClientJSON());
    if (req.query.page !== undefined || req.query.size !== undefined) {
      return res.json(paginateList(items, req.query));
    }
    return res.json(items);
  } catch (err) {
    return next(err);
  }
}

export async function searchProducts(req, res, next) {
  try {
    const q = String(req.query.q || req.query.search || '').trim();
    const filter = { active: { $ne: false } };
    if (q) {
      const regex = new RegExp(q, 'i');
      filter.$or = [
        { name: regex },
        { title: regex },
        { description: regex },
        { shortDescription: regex },
        { category: regex },
        { tags: regex },
      ];
    }
    const docs = await Product.find(filter).sort({ createdAt: -1 });
    const items = docs.map((p) => p.toClientJSON());
    if (req.query.page !== undefined || req.query.size !== undefined) {
      return res.json(paginateList(items, req.query));
    }
    return res.json(items);
  } catch (err) {
    return next(err);
  }
}

export async function getRecommendations(_req, res, next) {
  try {
    const docs = await Product.find({ active: { $ne: false } }).sort({ createdAt: -1 }).limit(8);
    return res.json(docs.map((p) => p.toClientJSON()));
  } catch (err) {
    return next(err);
  }
}

export async function getCategories(_req, res, next) {
  try {
    const defaultCats = [
      'HANDBAGS',
      'TROLLEY_BAGS',
      'SCHOOL_BAGS',
      'COLLEGE_BAGS',
      'KIDS_BAGS',
      'OFFICE_BAGS',
      'SLING_BAGS',
      'TRAVELLING_KIT',
      'LAPTOP_BAGS',
      'OTHER',
    ];
    const distinctCats = await Product.distinct('category');
    const merged = Array.from(new Set([...defaultCats, ...(distinctCats || []).filter(Boolean)]));
    return res.json(merged);
  } catch (err) {
    return next(err);
  }
}

export async function getAdminProducts(req, res, next) {
  try {
    const docs = await Product.find({}).sort({ createdAt: -1 });
    const items = docs.map((p) => p.toClientJSON());
    if (req.query.page !== undefined || req.query.size !== undefined) {
      return res.json(paginateList(items, req.query));
    }
    return res.json(items);
  } catch (err) {
    return next(err);
  }
}

export async function getProductById(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ message: 'Product not found' });
    }
    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    return res.json(product.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function createProduct(req, res, next) {
  try {
    const body = req.body || {};
    const productName = body.name || body.title || 'Product';
    const stockVal =
      body.stockQuantity !== undefined && body.stockQuantity !== null
        ? Number(body.stockQuantity)
        : body.stock !== undefined && body.stock !== null
        ? Number(body.stock)
        : 0;
    const primaryImage = body.mainImage || body.image || body.imageUrl || (Array.isArray(body.images) && body.images[0]) || '';

    const created = await Product.create({
      ...body,
      name: productName,
      title: productName,
      stockQuantity: stockVal,
      stock: stockVal,
      mainImage: primaryImage,
      image: primaryImage,
      imageUrl: primaryImage,
    });
    return res.status(201).json(created.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const body = { ...(req.body || {}) };
    if (body.name && !body.title) body.title = body.name;
    if (body.title && !body.name) body.name = body.title;
    if (body.stockQuantity !== undefined && body.stock === undefined) body.stock = Number(body.stockQuantity);
    if (body.stock !== undefined && body.stockQuantity === undefined) body.stockQuantity = Number(body.stock);
    if (body.mainImage && !body.image) body.image = body.mainImage;
    if (body.mainImage && !body.imageUrl) body.imageUrl = body.mainImage;

    const updated = await Product.findByIdAndUpdate(req.params.id, body, { new: true });
    if (!updated) {
      return res.status(404).json({ message: 'Product not found' });
    }
    return res.json(updated.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const deleted = await Product.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Product not found' });
    }
    return res.json({ message: 'Product deleted', deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
}