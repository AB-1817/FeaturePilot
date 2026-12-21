import { sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, res) {
  return sendError(res, 404, 'ROUTE_NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`);
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err?.isOperational) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  // Mongoose duplicate key error
  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0] ?? 'field';
    return sendError(res, 409, 'DUPLICATE_KEY', `A record with this ${field} already exists`);
  }

  // Mongoose validation error
  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors ?? {}).map((e) => ({
      path: e.path,
      message: e.message,
    }));
    return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', details);
  }

  // Mongoose bad ObjectId cast
  if (err?.name === 'CastError') {
    return sendError(res, 400, 'INVALID_ID', `Invalid value for ${err.path}`);
  }

  // JSON syntax error in request body
  if (err?.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body');
  }

  // Payload too large
  if (err?.type === 'entity.too.large') {
    return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds size limit');
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[FeaturePilot Error]', err?.message ?? err);
  }

  return sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred');
}
