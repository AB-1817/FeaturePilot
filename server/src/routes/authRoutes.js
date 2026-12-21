import { Router } from 'express';
import { login, logout, me } from '../controllers/authController.js';
import { requireAuth, verifyOrigin } from '../middleware/auth.js';
import { loginRateLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { loginSchema } from '../validators/authValidators.js';

const router = Router();

router.post('/login', verifyOrigin, loginRateLimiter, validate({ body: loginSchema }), login);
router.post('/logout', verifyOrigin, logout);
router.get('/me', requireAuth, me);

export default router;
