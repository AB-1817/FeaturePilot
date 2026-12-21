import { z } from 'zod';
import { ENVIRONMENTS } from '../config/constants.js';

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier format');

export const projectParamsSchema = z.object({
  projectId: objectIdSchema,
});

export const rotateKeyParamsSchema = z.object({
  projectId: objectIdSchema,
  environment: z.enum(ENVIRONMENTS, {
    errorMap: () => ({
      message: 'Environment must be development, staging, or production',
    }),
  }),
});

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Project name must be at least 2 characters')
    .max(80, 'Project name must be at most 80 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .min(2)
    .max(64)
    .optional()
    .or(z.literal('')),
  description: z.string().trim().max(500).optional().default(''),
});

export const updateProjectSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Project name must be at least 2 characters')
      .max(80, 'Project name must be at most 80 characters')
      .optional(),
    description: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.name !== undefined || data.description !== undefined, {
    message: 'At least one field (name or description) must be provided',
  });

export const auditLogQuerySchema = z.object({
  action: z.string().trim().max(64).optional(),
  entityType: z.enum(['project', 'feature_flag', 'api_key']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
