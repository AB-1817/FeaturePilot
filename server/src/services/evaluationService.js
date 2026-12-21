import crypto from 'node:crypto';
import {
  BUCKET_RANGE,
  ENVIRONMENTS,
  EVALUATION_REASONS,
} from '../config/constants.js';
import { badRequest } from '../utils/AppError.js';

/**
 * Deterministically maps (environment, flagKey, userId) to an integer bucket
 * in the range [0, 9999] using SHA-256.
 *
 * Why SHA-256?
 * - Uniform distribution across users so rollout percentages behave accurately.
 * - Completely stateless and deterministic across servers/restarts (unlike Math.random()).
 * - Scoping by environment and flagKey ensures a user's bucket for one flag or
 *   environment does not correlate with another.
 */
export function computeBucket(environment, flagKey, userId) {
  if (!ENVIRONMENTS.includes(environment)) {
    throw badRequest(`Invalid environment: ${environment}`, 'INVALID_ENVIRONMENT');
  }
  if (typeof flagKey !== 'string' || !flagKey.trim()) {
    throw badRequest('flagKey must be a non-empty string', 'INVALID_FLAG_KEY');
  }
  if (typeof userId !== 'string' || !userId.trim()) {
    throw badRequest('userId must be a non-empty string', 'INVALID_USER_ID');
  }

  const normalizedKey = flagKey.trim().toLowerCase();
  const normalizedUserId = userId.trim();
  const hashInput = `${environment}:${normalizedKey}:${normalizedUserId}`;

  const digest = crypto.createHash('sha256').update(hashInput, 'utf8').digest();
  // Read the first 4 bytes as an unsigned 32-bit big-endian integer
  const numericValue = digest.readUInt32BE(0);
  return numericValue % BUCKET_RANGE;
}

/**
 * Evaluates a single feature flag for a given environment and user ID.
 *
 * Evaluation precedence:
 * 1. Flag missing -> disabled (flag_not_found)
 * 2. Environment config missing or disabled -> disabled (flag_disabled)
 * 3. User in excludedUserIds -> disabled (user_excluded)
 * 4. User in includedUserIds -> enabled (user_included)
 * 5. Deterministic SHA-256 percentage rollout -> enabled/disabled (percentage_rollout)
 */
export function evaluateFlag({ flag, environment, flagKey, userId }) {
  if (!ENVIRONMENTS.includes(environment)) {
    throw badRequest(`Invalid environment: ${environment}`, 'INVALID_ENVIRONMENT');
  }
  if (typeof userId !== 'string' || !userId.trim()) {
    throw badRequest('userId must be a non-empty string', 'INVALID_USER_ID');
  }
  const normalizedUserId = userId.trim();
  const resolvedKey = (flag?.key ?? flagKey ?? '').trim().toLowerCase();

  if (!flag) {
    return {
      enabled: false,
      reason: EVALUATION_REASONS.FLAG_NOT_FOUND,
    };
  }

  const envConfig = flag.environments?.[environment];

  // Missing environment configuration defaults safely to disabled.
  if (!envConfig || envConfig.enabled !== true) {
    return {
      enabled: false,
      reason: EVALUATION_REASONS.FLAG_DISABLED,
    };
  }

  const rolloutPercentage = Number(envConfig.rolloutPercentage ?? 0);
  if (!Number.isFinite(rolloutPercentage) || rolloutPercentage < 0 || rolloutPercentage > 100) {
    throw badRequest(
      `Invalid rolloutPercentage (${envConfig.rolloutPercentage}) for flag "${resolvedKey}"`,
      'INVALID_FLAG_CONFIG'
    );
  }

  const excludedUserIds = Array.isArray(envConfig.excludedUserIds)
    ? envConfig.excludedUserIds
    : [];
  const includedUserIds = Array.isArray(envConfig.includedUserIds)
    ? envConfig.includedUserIds
    : [];

  // Exclusion always takes precedence over inclusion and rollout.
  if (excludedUserIds.includes(normalizedUserId)) {
    return {
      enabled: false,
      reason: EVALUATION_REASONS.USER_EXCLUDED,
    };
  }

  if (includedUserIds.includes(normalizedUserId)) {
    return {
      enabled: true,
      reason: EVALUATION_REASONS.USER_INCLUDED,
    };
  }

  const threshold = Math.round(rolloutPercentage * 100);
  if (threshold <= 0) {
    return {
      enabled: false,
      reason: EVALUATION_REASONS.PERCENTAGE_ROLLOUT,
    };
  }
  if (threshold >= BUCKET_RANGE) {
    return {
      enabled: true,
      reason: EVALUATION_REASONS.PERCENTAGE_ROLLOUT,
    };
  }

  const bucket = computeBucket(environment, resolvedKey, normalizedUserId);

  return {
    enabled: bucket < threshold,
    reason: EVALUATION_REASONS.PERCENTAGE_ROLLOUT,
  };
}

/**
 * Evaluates a list of flag keys against a Map<flagKey, flagDocument>.
 * Returns a plain object keyed by normalized flagKey with { enabled, reason }.
 * Internal targeting lists and secrets are never included in the result.
 */
export function evaluateFlagsMap({ flagsMap, environment, flagKeys, userId }) {
  const results = {};

  for (const rawKey of flagKeys) {
    const key = String(rawKey).trim().toLowerCase();
    if (!key) continue;
    const flag = flagsMap.get(key) ?? null;
    results[key] = evaluateFlag({
      flag,
      environment,
      flagKey: key,
      userId,
    });
  }

  return results;
}
