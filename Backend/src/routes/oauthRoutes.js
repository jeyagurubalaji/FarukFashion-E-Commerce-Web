import { Router } from 'express';
import { startGoogleOAuth, handleGoogleCallback } from '../controllers/oauthController.js';

const router = Router();

router.get('/authorization/google', startGoogleOAuth);
router.get('/callback/google', handleGoogleCallback);

export default router;
