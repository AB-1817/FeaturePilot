import { AuditLog } from '../models/AuditLog.js';

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'plainkey',
  'apikey',
  'keyhash',
  'token',
  'jwt',
  'secret',
  'authorization',
  'cookie',
]);

function sanitizeChanges(value, depth = 0) {
  if (value === null || value === undefined || depth > 5) return value ?? null;
  if (typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => sanitizeChanges(item, depth + 1));
  }

  const cleaned = {};
  for (const [key, val] of Object.entries(value)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      cleaned[key] = '[REDACTED]';
    } else {
      cleaned[key] = sanitizeChanges(val, depth + 1);
    }
  }
  return cleaned;
}

export async function recordAuditLog({
  actorId,
  projectId,
  action,
  entityType,
  entityId = null,
  description,
  changes = null,
}) {
  return AuditLog.create({
    actorId,
    projectId,
    action,
    entityType,
    entityId,
    description: String(description).slice(0, 500),
    changes: sanitizeChanges(changes),
  });
}

export async function listProjectAuditLogs({
  projectId,
  action,
  entityType,
  page = 1,
  limit = 25,
}) {
  const query = { projectId };
  if (action) query.action = action;
  if (entityType) query.entityType = entityType;

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (safePage - 1) * safeLimit;

  const [items, total] = await Promise.all([
    AuditLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('actorId', 'name email'),
    AuditLog.countDocuments(query),
  ]);

  return {
    items: items.map((doc) => doc.toSafeJSON()),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}
