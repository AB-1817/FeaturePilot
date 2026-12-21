import { Router } from 'express';
import { evaluatePublic } from '../controllers/evaluationController.js';
import { requireApiKey } from '../middleware/apiKeyAuth.js';
import { publicEvaluateRateLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { publicEvaluateSchema } from '../validators/evaluationValidators.js';

const router = Router();

router.post(
  '/evaluate',
  publicEvaluateRateLimiter,
  requireApiKey,
  validate({ body: publicEvaluateSchema }),
  evaluatePublic
);

export default router;
