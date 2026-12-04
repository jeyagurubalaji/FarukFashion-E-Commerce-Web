import { Offer } from '../models/Offer.js';

export async function getOffers(_req, res, next) {
  try {
    const offers = await Offer.find({ active: { $ne: false } }).sort({ displayOrder: 1, createdAt: -1 });
    return res.json(offers.map((o) => o.toClientJSON()));
  } catch (err) {
    return next(err);
  }
}

export async function getBannerOffers(_req, res, next) {
  try {
    const now = Date.now();
    const docs = await Offer.find({ active: { $ne: false } }).sort({ displayOrder: 1, createdAt: -1 });
    const items = docs.map((o) => o.toClientJSON());
    const live = items.filter((o) => {
      const show = o.showOnHomeBanner !== false && o.showOnHome !== false && o.onHome !== false;
      if (!show) return false;
      const start = o.startDate ? new Date(o.startDate).getTime() : 0;
      const end = o.endDate ? new Date(o.endDate).getTime() : Infinity;
      return now >= start && now <= end;
    });
    return res.json(live);
  } catch (err) {
    return next(err);
  }
}

export async function getAdminOffers(_req, res, next) {
  try {
    const offers = await Offer.find({}).sort({ displayOrder: 1, createdAt: -1 });
    return res.json(offers.map((o) => o.toClientJSON()));
  } catch (err) {
    return next(err);
  }
}

export async function createOffer(req, res, next) {
  try {
    const body = { ...(req.body || {}) };
    const bannerFlag =
      body.showOnHomeBanner !== undefined
        ? !!body.showOnHomeBanner
        : body.onHome !== undefined
        ? !!body.onHome
        : body.showOnHome !== undefined
        ? !!body.showOnHome
        : true;
    body.showOnHomeBanner = bannerFlag;
    body.showOnHome = bannerFlag;
    body.onHome = bannerFlag;
    if (body.endDate && !body.expiresAt) body.expiresAt = body.endDate;
    if (body.minOrderValue !== undefined && body.minOrderAmount === undefined) {
      body.minOrderAmount = body.minOrderValue;
    }
    if (body.couponCode && !body.code) {
      body.code = body.couponCode;
    }

    const created = await Offer.create(body);
    return res.status(201).json(created.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function updateOffer(req, res, next) {
  try {
    const body = { ...(req.body || {}) };
    if (body.showOnHomeBanner !== undefined) {
      body.showOnHome = !!body.showOnHomeBanner;
      body.onHome = !!body.showOnHomeBanner;
    } else if (body.onHome !== undefined) {
      body.showOnHomeBanner = !!body.onHome;
      body.showOnHome = !!body.onHome;
    } else if (body.showOnHome !== undefined) {
      body.showOnHomeBanner = !!body.showOnHome;
      body.onHome = !!body.showOnHome;
    }
    if (body.endDate && !body.expiresAt) body.expiresAt = body.endDate;
    if (body.minOrderValue !== undefined && body.minOrderAmount === undefined) {
      body.minOrderAmount = body.minOrderValue;
    }
    if (body.couponCode && !body.code) {
      body.code = body.couponCode;
    }

    const updated = await Offer.findByIdAndUpdate(req.params.id, body, { new: true });
    if (!updated) {
      return res.status(404).json({ message: 'Offer not found' });
    }
    return res.json(updated.toClientJSON());
  } catch (err) {
    return next(err);
  }
}

export async function deleteOffer(req, res, next) {
  try {
    const deleted = await Offer.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: 'Offer not found' });
    }
    return res.json({ message: 'Offer deleted', deleted: true, id: req.params.id });
  } catch (err) {
    return next(err);
  }
}