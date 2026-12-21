import { AUTH_COOKIE_NAME } from '../config/constants.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { verifyAuthToken } from '../services/authService.js';
import { forbidden, unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const requireAuth = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    throw unauthorized('Authentication required', 'UNAUTHORIZED');
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    throw unauthorized('Invalid or expired session', 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw unauthorized('User account no longer exists', 'UNAUTHORIZED');
  }

  req.user = user;
  next();
});

/**
 * Verifies the Origin header on cookie-authenticated mutation requests
 * as an additional defense-in-depth layer alongside SameSite cookies.
 */
export function verifyOrigin(req, res, next) {
  if (!MUTATING_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.headers.origin;
  if (!origin) {
    // Non-browser clients (curl, Supertest, server-to-server) omit Origin.
    return next();
  }

  if (env.allowedOrigins.includes(origin)) {
    return next();
  }

  return next(forbidden('Cross-origin request rejected', 'INVALID_ORIGIN'));
}
