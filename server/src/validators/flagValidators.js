import { z } from 'zod';
import { ENVIRONMENTS, MAX_TARGETING_USERS } from '../config/constants.js';
import { objectIdSchema } from './projectValidators.js';

const userIdArraySchema = z
  .array(z.string().trim().min(1, 'User ID cannot be empty').max(128))
  .max(MAX_TARGETING_USERS, `Targeting list cannot exceed ${MAX_TARGETING_USERS} users`);

const envConfigSchema = z.object({
  enabled: z.boolean().default(false),
  rolloutPercentage: z
    .number({ invalid_type_error: 'Rollout percentage must be a number' })
    .min(0, 'Rollout percentage must be between 0 and 100')
    .max(100, 'Rollout percentage must be between 0 and 100')
    .default(0),
  includedUserIds: userIdArraySchema.default([]),
  excludedUserIds: userIdArraySchema.default([]),
});

const partialEnvConfigSchema = z.object({
  enabled: z.boolean().optional(),
  rolloutPercentage: z
    .number({ invalid_type_error: 'Rollout percentage must be a number' })
    .min(0, 'Rollout percentage must be between 0 and 100')
    .max(100, 'Rollout percentage must be between 0 and 100')
    .optional(),
  includedUserIds: userIdArraySchema.optional(),
  excludedUserIds: userIdArraySchema.optional(),
});

export const flagParamsSchema = z.object({
  projectId: objectIdSchema,
  flagId: objectIdSchema,
});

export const flagQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  environment: z.enum(ENVIRONMENTS).optional(),
  enabled: z.enum(['true', 'false']).optional(),
  tag: z.string().trim().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const createFlagSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Feature name must be at least 2 characters')
    .max(100, 'Feature name must be at most 100 characters'),
  key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z][a-z0-9_]*$/,
      'Feature key must start with a lowercase letter and contain only lowercase letters, numbers, and underscores'
    )
    .min(2, 'Feature key must be at least 2 characters')
    .max(64, 'Feature key must be at most 64 characters'),
  description: z.string().trim().max(500).optional().default(''),
  tags: z.array(z.string().trim().min(1).max(32)).max(15).optional().default([]),
  environments: z
    .object({
      development: envConfigSchema.optional(),
      staging: envConfigSchema.optional(),
      production: envConfigSchema.optional(),
    })
    .optional()
    .default({}),
});

export const updateFlagSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Feature name must be at least 2 characters')
      .max(100, 'Feature name must be at most 100 characters')
      .optional(),
    description: z.string().trim().max(500).optional(),
    tags: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
    environments: z
      .object({
        development: partialEnvConfigSchema.optional(),
        staging: partialEnvConfigSchema.optional(),
        production: partialEnvConfigSchema.optional(),
      })
      .optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.description !== undefined ||
      data.tags !== undefined ||
      data.environments !== undefined,
    { message: 'At least one field must be provided for update' }
  );
