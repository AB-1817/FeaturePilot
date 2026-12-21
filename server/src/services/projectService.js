import mongoose from 'mongoose';
import { AUDIT_ACTIONS, ENVIRONMENTS } from '../config/constants.js';
import { FeatureFlag } from '../models/FeatureFlag.js';
import { Project } from '../models/Project.js';
import { badRequest, conflict, notFound } from '../utils/AppError.js';
import { generateEnvironmentApiKey, hashApiKey } from '../utils/apiKey.js';
import { toSlug } from '../utils/normalize.js';
import { recordAuditLog } from './auditService.js';

function assertValidObjectId(id, label = 'projectId') {
  if (!mongoose.isValidObjectId(id)) {
    throw badRequest(`Invalid ${label}`, 'INVALID_ID');
  }
}

export async function listProjects() {
  const [projects, flagCounts] = await Promise.all([
    Project.find().sort({ createdAt: -1 }),
    FeatureFlag.aggregate([
      {
        $group: {
          _id: '$projectId',
          totalFlags: { $sum: 1 },
          devEnabled: {
            $sum: { $cond: ['$environments.development.enabled', 1, 0] },
          },
          stgEnabled: {
            $sum: { $cond: ['$environments.staging.enabled', 1, 0] },
          },
          prdEnabled: {
            $sum: { $cond: ['$environments.production.enabled', 1, 0] },
          },
        },
      },
    ]),
  ]);

  const countMap = new Map(flagCounts.map((c) => [c._id.toString(), c]));

  return projects.map((project) => {
    const stats = countMap.get(project._id.toString()) ?? {
      totalFlags: 0,
      devEnabled: 0,
      stgEnabled: 0,
      prdEnabled: 0,
    };
    return {
      ...project.toSafeJSON(),
      stats: {
        totalFlags: stats.totalFlags,
        enabledByEnvironment: {
          development: stats.devEnabled,
          staging: stats.stgEnabled,
          production: stats.prdEnabled,
        },
      },
    };
  });
}

export async function getProjectById(projectId) {
  assertValidObjectId(projectId, 'projectId');
  const project = await Project.findById(projectId);
  if (!project) {
    throw notFound('Project not found', 'PROJECT_NOT_FOUND');
  }
  const flagCount = await FeatureFlag.countDocuments({ projectId: project._id });
  return {
    ...project.toSafeJSON(),
    stats: {
      totalFlags: flagCount,
    },
  };
}

export async function createProject({ name, slug, description = '', actorId }) {
  const resolvedSlug = toSlug(slug || name);
  if (!resolvedSlug || resolvedSlug.length < 2) {
    throw badRequest('Project slug must be at least 2 characters', 'INVALID_SLUG');
  }

  const existing = await Project.findOne({ slug: resolvedSlug });
  if (existing) {
    throw conflict(`A project with slug "${resolvedSlug}" already exists`, 'PROJECT_EXISTS');
  }

  const generatedKeys = {};
  const storedKeys = {};
  const oneTimePlainKeys = {};

  for (const envName of ENVIRONMENTS) {
    const generated = generateEnvironmentApiKey(envName);
    generatedKeys[envName] = generated;
    storedKeys[envName] = {
      keyHash: generated.keyHash,
      prefix: generated.prefix,
      rotatedAt: generated.rotatedAt,
    };
    oneTimePlainKeys[envName] = generated.plainKey;
  }

  const project = await Project.create({
    name: name.trim(),
    slug: resolvedSlug,
    description: description.trim(),
    environmentKeys: storedKeys,
    createdBy: actorId,
  });

  await recordAuditLog({
    actorId,
    projectId: project._id,
    action: AUDIT_ACTIONS.PROJECT_CREATED,
    entityType: 'project',
    entityId: project._id,
    description: `Created project "${project.name}" (${project.slug}) with environment API keys`,
    changes: {
      name: project.name,
      slug: project.slug,
      keyPrefixes: {
        development: storedKeys.development.prefix,
        staging: storedKeys.staging.prefix,
        production: storedKeys.production.prefix,
      },
    },
  });

  return {
    project: project.toSafeJSON(),
    apiKeys: oneTimePlainKeys,
  };
}

export async function updateProject({ projectId, updates, actorId }) {
  assertValidObjectId(projectId, 'projectId');
  const project = await Project.findById(projectId);
  if (!project) {
    throw notFound('Project not found', 'PROJECT_NOT_FOUND');
  }

  const changes = {};
  if (updates.name !== undefined && updates.name.trim() !== project.name) {
    changes.name = { from: project.name, to: updates.name.trim() };
    project.name = updates.name.trim();
  }
  if (updates.description !== undefined && updates.description.trim() !== project.description) {
    changes.description = { from: project.description, to: updates.description.trim() };
    project.description = updates.description.trim();
  }

  if (Object.keys(changes).length === 0) {
    return project.toSafeJSON();
  }

  await project.save();

  await recordAuditLog({
    actorId,
    projectId: project._id,
    action: AUDIT_ACTIONS.PROJECT_UPDATED,
    entityType: 'project',
    entityId: project._id,
    description: `Updated project "${project.name}"`,
    changes,
  });

  return project.toSafeJSON();
}

export async function deleteProject({ projectId, actorId }) {
  assertValidObjectId(projectId, 'projectId');
  const project = await Project.findById(projectId);
  if (!project) {
    throw notFound('Project not found', 'PROJECT_NOT_FOUND');
  }

  const flagCount = await FeatureFlag.countDocuments({ projectId: project._id });
  if (flagCount > 0) {
    throw conflict(
      `Cannot delete project "${project.name}" while it contains ${flagCount} feature flag(s). Delete all flags first.`,
      'PROJECT_HAS_FLAGS'
    );
  }

  await Project.deleteOne({ _id: project._id });

  // Audit logs are intentionally preserved for historical traceability.
  await recordAuditLog({
    actorId,
    projectId: project._id,
    action: AUDIT_ACTIONS.PROJECT_DELETED,
    entityType: 'project',
    entityId: project._id,
    description: `Deleted empty project "${project.name}" (${project.slug})`,
    changes: { name: project.name, slug: project.slug },
  });

  return { id: project._id.toString(), deleted: true };
}

export async function rotateEnvironmentApiKey({ projectId, environment, actorId }) {
  assertValidObjectId(projectId, 'projectId');
  if (!ENVIRONMENTS.includes(environment)) {
    throw badRequest(`Unsupported environment "${environment}"`, 'INVALID_ENVIRONMENT');
  }

  const project = await Project.findById(projectId);
  if (!project) {
    throw notFound('Project not found', 'PROJECT_NOT_FOUND');
  }

  const previousPrefix = project.environmentKeys[environment]?.prefix ?? null;
  const generated = generateEnvironmentApiKey(environment);

  project.environmentKeys[environment] = {
    keyHash: generated.keyHash,
    prefix: generated.prefix,
    rotatedAt: generated.rotatedAt,
  };
  await project.save();

  await recordAuditLog({
    actorId,
    projectId: project._id,
    action: AUDIT_ACTIONS.API_KEY_ROTATED,
    entityType: 'api_key',
    entityId: project._id,
    description: `Rotated ${environment} API key for project "${project.name}"`,
    changes: {
      environment,
      previousPrefix,
      newPrefix: generated.prefix,
    },
  });

  return {
    environment,
    prefix: generated.prefix,
    rotatedAt: generated.rotatedAt,
    apiKey: generated.plainKey,
  };
}

/**
 * Resolves a project and environment from a plaintext API key by hashing it
 * and querying the indexed keyHash fields.
 */
export async function resolveProjectByApiKey(plainKey) {
  if (typeof plainKey !== 'string' || !plainKey.trim()) {
    return null;
  }

  const keyHash = hashApiKey(plainKey.trim());
  const project = await Project.findOne({
    $or: [
      { 'environmentKeys.development.keyHash': keyHash },
      { 'environmentKeys.staging.keyHash': keyHash },
      { 'environmentKeys.production.keyHash': keyHash },
    ],
  }).select(
    '+environmentKeys.development.keyHash +environmentKeys.staging.keyHash +environmentKeys.production.keyHash'
  );

  if (!project) {
    return null;
  }

  let matchedEnvironment = null;
  for (const envName of ENVIRONMENTS) {
    if (project.environmentKeys[envName]?.keyHash === keyHash) {
      matchedEnvironment = envName;
      break;
    }
  }

  if (!matchedEnvironment) {
    return null;
  }

  return {
    project,
    environment: matchedEnvironment,
  };
}
