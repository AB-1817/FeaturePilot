import mongoose from 'mongoose';
import { AUDIT_ACTIONS, ENVIRONMENTS } from '../config/constants.js';
import { FeatureFlag } from '../models/FeatureFlag.js';
import { Project } from '../models/Project.js';
import { badRequest, conflict, notFound } from '../utils/AppError.js';
import { escapeRegex, normalizeTags, normalizeUserIds } from '../utils/normalize.js';
import { recordAuditLog } from './auditService.js';

function assertObjectId(id, label) {
  if (!mongoose.isValidObjectId(id)) {
    throw badRequest(`Invalid ${label}`, 'INVALID_ID');
  }
}

async function ensureProjectExists(projectId) {
  assertObjectId(projectId, 'projectId');
  const project = await Project.findById(projectId);
  if (!project) {
    throw notFound('Project not found', 'PROJECT_NOT_FOUND');
  }
  return project;
}

function normalizeEnvConfig(input = {}) {
  return {
    enabled: Boolean(input.enabled ?? false),
    rolloutPercentage: Number(input.rolloutPercentage ?? 0),
    includedUserIds: normalizeUserIds(input.includedUserIds ?? []),
    excludedUserIds: normalizeUserIds(input.excludedUserIds ?? []),
  };
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  return a.every((val, idx) => val === b[idx]);
}

function computeEnvDiff(prevCfg, nextCfg) {
  const diff = {};
  if (Boolean(prevCfg.enabled) !== Boolean(nextCfg.enabled)) {
    diff.enabled = { from: Boolean(prevCfg.enabled), to: Boolean(nextCfg.enabled) };
  }
  if (Number(prevCfg.rolloutPercentage) !== Number(nextCfg.rolloutPercentage)) {
    diff.rolloutPercentage = {
      from: Number(prevCfg.rolloutPercentage),
      to: Number(nextCfg.rolloutPercentage),
    };
  }
  if (!arraysEqual(prevCfg.includedUserIds ?? [], nextCfg.includedUserIds ?? [])) {
    diff.includedUserIds = {
      from: prevCfg.includedUserIds ?? [],
      to: nextCfg.includedUserIds ?? [],
    };
  }
  if (!arraysEqual(prevCfg.excludedUserIds ?? [], nextCfg.excludedUserIds ?? [])) {
    diff.excludedUserIds = {
      from: prevCfg.excludedUserIds ?? [],
      to: nextCfg.excludedUserIds ?? [],
    };
  }
  return Object.keys(diff).length > 0 ? diff : null;
}

export async function listFlags({
  projectId,
  search = '',
  environment,
  enabled,
  tag,
  page = 1,
  limit = 20,
}) {
  await ensureProjectExists(projectId);

  const query = { projectId };
  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    query.$or = [{ name: regex }, { key: regex }, { description: regex }];
  }
  if (tag && tag.trim()) {
    query.tags = tag.trim().toLowerCase();
  }
  if (environment && ENVIRONMENTS.includes(environment) && enabled !== undefined) {
    query[`environments.${environment}.enabled`] = enabled === 'true' || enabled === true;
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [flags, total] = await Promise.all([
    FeatureFlag.find(query).sort({ updatedAt: -1 }).skip(skip).limit(safeLimit),
    FeatureFlag.countDocuments(query),
  ]);

  return {
    items: flags.map((flag) => flag.toSafeJSON()),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getFlagById({ projectId, flagId }) {
  await ensureProjectExists(projectId);
  assertObjectId(flagId, 'flagId');

  const flag = await FeatureFlag.findOne({ _id: flagId, projectId });
  if (!flag) {
    throw notFound('Feature flag not found', 'FLAG_NOT_FOUND');
  }
  return flag.toSafeJSON();
}

export async function createFlag({ projectId, payload, actorId }) {
  await ensureProjectExists(projectId);

  const normalizedKey = payload.key.trim().toLowerCase();
  const duplicate = await FeatureFlag.findOne({ projectId, key: normalizedKey });
  if (duplicate) {
    throw conflict(
      `Feature flag with key "${normalizedKey}" already exists in this project`,
      'FLAG_KEY_EXISTS'
    );
  }

  const environments = {};
  for (const envName of ENVIRONMENTS) {
    environments[envName] = normalizeEnvConfig(payload.environments?.[envName]);
  }

  const flag = await FeatureFlag.create({
    projectId,
    name: payload.name.trim(),
    key: normalizedKey,
    description: (payload.description ?? '').trim(),
    tags: normalizeTags(payload.tags ?? []),
    environments,
    createdBy: actorId,
    updatedBy: actorId,
  });

  await recordAuditLog({
    actorId,
    projectId,
    action: AUDIT_ACTIONS.FLAG_CREATED,
    entityType: 'feature_flag',
    entityId: flag._id,
    description: `Created feature flag "${flag.key}"`,
    changes: {
      name: flag.name,
      key: flag.key,
      tags: flag.tags,
      environments: flag.toSafeJSON().environments,
    },
  });

  return flag.toSafeJSON();
}

export async function updateFlag({ projectId, flagId, payload, actorId }) {
  await ensureProjectExists(projectId);
  assertObjectId(flagId, 'flagId');

  const flag = await FeatureFlag.findOne({ _id: flagId, projectId });
  if (!flag) {
    throw notFound('Feature flag not found', 'FLAG_NOT_FOUND');
  }

  const changes = {};
  let rolloutChanged = false;
  let targetingChanged = false;

  if (payload.name !== undefined && payload.name.trim() !== flag.name) {
    changes.name = { from: flag.name, to: payload.name.trim() };
    flag.name = payload.name.trim();
  }

  if (payload.description !== undefined && payload.description.trim() !== flag.description) {
    changes.description = { from: flag.description, to: payload.description.trim() };
    flag.description = payload.description.trim();
  }

  if (payload.tags !== undefined) {
    const nextTags = normalizeTags(payload.tags);
    if (!arraysEqual(flag.tags ?? [], nextTags)) {
      changes.tags = { from: flag.tags ?? [], to: nextTags };
      flag.tags = nextTags;
    }
  }

  if (payload.environments) {
    const envChanges = {};
    for (const envName of ENVIRONMENTS) {
      const incoming = payload.environments[envName];
      if (!incoming) continue;

      const current = flag.environments[envName] ?? {
        enabled: false,
        rolloutPercentage: 0,
        includedUserIds: [],
        excludedUserIds: [],
      };

      const nextCfg = {
        enabled: incoming.enabled !== undefined ? Boolean(incoming.enabled) : Boolean(current.enabled),
        rolloutPercentage:
          incoming.rolloutPercentage !== undefined
            ? Number(incoming.rolloutPercentage)
            : Number(current.rolloutPercentage),
        includedUserIds:
          incoming.includedUserIds !== undefined
            ? normalizeUserIds(incoming.includedUserIds)
            : current.includedUserIds ?? [],
        excludedUserIds:
          incoming.excludedUserIds !== undefined
            ? normalizeUserIds(incoming.excludedUserIds)
            : current.excludedUserIds ?? [],
      };

      const diff = computeEnvDiff(current, nextCfg);
      if (diff) {
        envChanges[envName] = diff;
        if (diff.rolloutPercentage) rolloutChanged = true;
        if (diff.includedUserIds || diff.excludedUserIds) targetingChanged = true;
        flag.environments[envName] = nextCfg;
      }
    }

    if (Object.keys(envChanges).length > 0) {
      changes.environments = envChanges;
    }
  }

  if (Object.keys(changes).length === 0) {
    return flag.toSafeJSON();
  }

  flag.updatedBy = actorId;
  await flag.save();

  let action = AUDIT_ACTIONS.FLAG_UPDATED;
  if (rolloutChanged && !targetingChanged && !changes.name && !changes.description && !changes.tags) {
    action = AUDIT_ACTIONS.FLAG_ROLLOUT_UPDATED;
  } else if (targetingChanged && !rolloutChanged && !changes.name && !changes.description && !changes.tags) {
    action = AUDIT_ACTIONS.FLAG_TARGETING_UPDATED;
  }

  await recordAuditLog({
    actorId,
    projectId,
    action,
    entityType: 'feature_flag',
    entityId: flag._id,
    description: `Updated feature flag "${flag.key}"`,
    changes,
  });

  return flag.toSafeJSON();
}

export async function deleteFlag({ projectId, flagId, actorId }) {
  await ensureProjectExists(projectId);
  assertObjectId(flagId, 'flagId');

  const flag = await FeatureFlag.findOneAndDelete({ _id: flagId, projectId });
  if (!flag) {
    throw notFound('Feature flag not found', 'FLAG_NOT_FOUND');
  }

  // Audit history is preserved even after deleting the flag.
  await recordAuditLog({
    actorId,
    projectId,
    action: AUDIT_ACTIONS.FLAG_DELETED,
    entityType: 'feature_flag',
    entityId: flag._id,
    description: `Deleted feature flag "${flag.key}" (${flag.name})`,
    changes: {
      name: flag.name,
      key: flag.key,
    },
  });

  return { id: flag._id.toString(), key: flag.key, deleted: true };
}
