import { User } from '../models/User.js';
import { Product } from '../models/Product.js';
import { Order } from '../models/Order.js';
import { Offer } from '../models/Offer.js';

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

export async function getDashboardStats(_req, res, next) {
  try {
    const [allProducts, allOrders, totalOffers, customerUsers] = await Promise.all([
      Product.find({}).lean(),
      Order.find({}).populate('user', 'name fullName email phone').sort({ createdAt: -1 }).lean(),
      Offer.countDocuments(),
      User.find({ role: { $ne: 'ADMIN' } }).lean(),
    ]);

    const totalProducts = allProducts.length;
    const activeProducts = allProducts.filter((p) => p.active !== false).length;
    const lowStockDocs = allProducts.filter((p) => {
      const stockVal =
        p.stockQuantity !== undefined && p.stockQuantity !== null
          ? Number(p.stockQuantity)
          : Number(p.stock || 0);
      const threshold = Number(p.lowStockThreshold ?? 5);
      return stockVal <= threshold;
    });

    const totalOrders = allOrders.length;
    const pendingOrders = allOrders.filter((o) =>
      ['PLACED', 'PENDING', 'PROCESSING'].includes(String(o.status || o.orderStatus || '').toUpperCase())
    ).length;

    const paidOrders = allOrders.filter(
      (o) =>
        String(o.paymentStatus || '').toUpperCase() === 'PAID' &&
        String(o.status || o.orderStatus || '').toUpperCase() !== 'CANCELLED'
    );
    const totalRevenue = paidOrders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);

    const recentOrders = allOrders.slice(0, 10).map((o) => {
      const u = typeof o.user === 'object' && o.user !== null ? o.user : null;
      const addr = typeof o.shippingAddress === 'object' && o.shippingAddress !== null ? o.shippingAddress : {};
      return {
        id: String(o._id),
        _id: String(o._id),
        orderNumber: o.orderNumber || `FF-${String(o._id).slice(-6).toUpperCase()}`,
        customerName:
          o.customerName || u?.fullName || u?.name || addr.fullName || addr.name || u?.email || 'Customer',
        totalAmount: Number(o.totalAmount || 0),
        status: o.status || o.orderStatus || 'PENDING',
        paymentStatus: o.paymentStatus || 'PENDING',
        createdAt: o.createdAt,
      };
    });

    const lowStockProducts = lowStockDocs.slice(0, 10).map((p) => ({
      id: String(p._id),
      _id: String(p._id),
      name: p.name || p.title || 'Product',
      stockQuantity:
        p.stockQuantity !== undefined && p.stockQuantity !== null
          ? Number(p.stockQuantity)
          : Number(p.stock || 0),
    }));

    const totalCustomers = customerUsers.length;

    return res.json({
      totalUsers: totalCustomers,
      totalCustomers,
      totalProducts,
      activeProducts,
      totalOrders,
      totalOffers,
      pendingOrders,
      lowStockCount: lowStockDocs.length,
      totalRevenue,
      revenue: totalRevenue,
      recentOrders,
      lowStockProducts,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAllOrders(req, res, next) {
  try {
    const filter = {};
    if (req.query.status) {
      const st = String(req.query.status).trim();
      filter.$or = [{ status: st }, { orderStatus: st }];
    }
    const docs = await Order.find(filter).populate('user', 'name fullName email phone').sort({ createdAt: -1 });
    const items = docs.map((o) => o.toClientJSON());

    if (req.query.page !== undefined || req.query.size !== undefined) {
      return res.json(paginateList(items, req.query));
    }
    return res.json(items);
  } catch (err) {
    return next(err);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const body = req.body || {};
    const query = req.query || {};
    const resolvedStatus = body.status ?? query.status ?? body.orderStatus ?? query.orderStatus;
    const paymentStatus = body.paymentStatus ?? query.paymentStatus;

    const updates = {};
    if (resolvedStatus !== undefined) {
      updates.status = resolvedStatus;
      updates.orderStatus = resolvedStatus;
    }
    if (paymentStatus !== undefined) {
      updates.paymentStatus = paymentStatus;
    }

    const updated = await Order.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!updated) {
      return res.status(404).json({ message: 'Order not found' });
    }
    return res.json(updated.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function updateOrder(req, res, next) {
  try {
    const body = { ...(req.body || {}) };
    if (body.status && !body.orderStatus) body.orderStatus = body.status;
    if (body.orderStatus && !body.status) body.status = body.orderStatus;

    const updated = await Order.findByIdAndUpdate(req.params.id, body, { new: true });
    if (!updated) {
      return res.status(404).json({ message: 'Order not found' });
    }
    return res.json(updated.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function deleteOrder(req, res, next) {
  try {
    const deleted = await Order.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Order not found' });
    }
    return res.json({ message: 'Order deleted', deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
}

export async function getCustomers(req, res, next) {
  try {
    const docs = await User.find({ role: { $ne: 'ADMIN' } }).select('-password').sort({ createdAt: -1 });
    const items = docs.map((u) => u.toSafeJSON());

    if (req.query.page !== undefined || req.query.size !== undefined) {
      return res.json(paginateList(items, req.query));
    }
    return res.json(items);
  } catch (err) {
    return next(err);
  }
}

export async function updateCustomer(req, res, next) {
  try {
    const body = { ...(req.body || {}) };
    if ((body.firstName || body.lastName) && !body.fullName && !body.name) {
      const full = `${body.firstName || ''} ${body.lastName || ''}`.trim();
      if (full) {
        body.name = full;
        body.fullName = full;
      }
    }
    const updated = await User.findByIdAndUpdate(req.params.id, body, { new: true }).select('-password');
    if (!updated) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    return res.json(updated.toSafeJSON());
  } catch (err) {
    return next(err);
  }
}

export async function deleteCustomer(req, res, next) {
  try {
    const target = await User.findById(req.params.id).lean();
    if (!target) {
      return res.status(404).json({ message: 'Customer not found' });
    }
    if (String(target.role || '').toUpperCase() === 'ADMIN') {
      return res.status(403).json({ message: 'Cannot delete admin account' });
    }
    await User.findByIdAndDelete(req.params.id);
    return res.json({ message: 'Customer deleted', deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
}