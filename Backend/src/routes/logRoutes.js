import { Router } from 'express';
import { getLogs } from '../controllers/logController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', protect, adminOnly, getLogs);

export default router;
