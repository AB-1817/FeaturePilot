import { API_KEY_HEADER } from '../config/constants.js';
import { resolveProjectByApiKey } from '../services/projectService.js';
import { unauthorized } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const requireApiKey = asyncHandler(async (req, res, next) => {
  const rawKey = req.headers[API_KEY_HEADER];
  if (typeof rawKey !== 'string' || !rawKey.trim()) {
    throw unauthorized('Missing X-FeaturePilot-Key header', 'MISSING_API_KEY');
  }

  const resolved = await resolveProjectByApiKey(rawKey);
  if (!resolved) {
    throw unauthorized('Invalid or rotated API key', 'INVALID_API_KEY');
  }

  req.apiContext = resolved; // { project, environment }
  next();
});
