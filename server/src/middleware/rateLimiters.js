import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';

export const loginRateLimiter = rateLimit({
  windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  max: env.LOGIN_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (req, res) =>
    sendError(
      res,
      429,
      'RATE_LIMIT_EXCEEDED',
      'Too many login attempts. Please try again later.'
    ),
});

export const publicEvaluateRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (req, res) =>
    sendError(
      res,
      429,
      'RATE_LIMIT_EXCEEDED',
      'Rate limit exceeded for evaluation endpoint.'
    ),
});
