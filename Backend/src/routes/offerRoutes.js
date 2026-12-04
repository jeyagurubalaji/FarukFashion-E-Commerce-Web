import { Router } from 'express';
import { getOffers, getBannerOffers, createOffer, updateOffer, deleteOffer } from '../controllers/offerController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', getOffers);
router.get('/banners', getBannerOffers);
router.post('/', protect, adminOnly, createOffer);
router.put('/:id', protect, adminOnly, updateOffer);
router.delete('/:id', protect, adminOnly, deleteOffer);

export default router;