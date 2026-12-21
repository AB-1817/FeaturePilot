import { z } from 'zod';
import { ENVIRONMENTS, MAX_EVALUATE_FLAGS } from '../config/constants.js';

const flagKeySchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Flag key cannot be empty')
  .max(64);

export const publicEvaluateSchema = z.object({
  userId: z
    .string()
    .trim()
    .min(1, 'userId is required')
    .max(128, 'userId must be at most 128 characters'),
  flagKeys: z
    .array(flagKeySchema)
    .max(MAX_EVALUATE_FLAGS, `Cannot evaluate more than ${MAX_EVALUATE_FLAGS} flags per request`)
    .optional(),
});

export const adminEvaluateSchema = z.object({
  environment: z.enum(ENVIRONMENTS, {
    errorMap: () => ({
      message: 'Environment must be development, staging, or production',
    }),
  }),
  userId: z
    .string()
    .trim()
    .min(1, 'userId is required')
    .max(128, 'userId must be at most 128 characters'),
  flagKeys: z
    .array(flagKeySchema)
    .max(MAX_EVALUATE_FLAGS, `Cannot evaluate more than ${MAX_EVALUATE_FLAGS} flags per request`)
    .optional(),
});
