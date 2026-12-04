import { Router } from 'express';
import { uploadMiddleware, handleFileUpload } from '../controllers/uploadController.js';
import { protect, adminOnly } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/', protect, adminOnly, uploadMiddleware.single('file'), handleFileUpload);

export default router;
