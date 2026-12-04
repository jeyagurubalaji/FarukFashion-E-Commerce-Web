import { Router } from 'express';
import {
  register,
  login,
  getMe,
  updateProfile,
  forgotPassword,
  verifyOtp,
  resetPassword,
  oauthExchange,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.post('/forgot-password', forgotPassword);
router.post('/verify-otp', verifyOtp);
router.post('/otp/verify', verifyOtp);
router.post('/reset-password', resetPassword);
router.post('/otp/reset-password', resetPassword);
router.post('/forgot-password/reset', resetPassword);
router.post('/oauth/exchange', oauthExchange);

export default router;