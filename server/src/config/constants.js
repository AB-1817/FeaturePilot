export const ENVIRONMENTS = Object.freeze([
  'development',
  'staging',
  'production',
]);

export const ENV_KEY_PREFIXES = Object.freeze({
  development: 'fp_dev_',
  staging: 'fp_stg_',
  production: 'fp_prd_',
});

export const EVALUATION_REASONS = Object.freeze({
  FLAG_NOT_FOUND: 'flag_not_found',
  FLAG_DISABLED: 'flag_disabled',
  USER_EXCLUDED: 'user_excluded',
  USER_INCLUDED: 'user_included',
  PERCENTAGE_ROLLOUT: 'percentage_rollout',
});

export const AUDIT_ACTIONS = Object.freeze({
  PROJECT_CREATED: 'project.created',
  PROJECT_UPDATED: 'project.updated',
  PROJECT_DELETED: 'project.deleted',
  API_KEY_ROTATED: 'api_key.rotated',
  FLAG_CREATED: 'flag.created',
  FLAG_UPDATED: 'flag.updated',
  FLAG_DELETED: 'flag.deleted',
  FLAG_ROLLOUT_UPDATED: 'flag.rollout_updated',
  FLAG_TARGETING_UPDATED: 'flag.targeting_updated',
});

export const AUTH_COOKIE_NAME = 'fp_token';
export const API_KEY_HEADER = 'x-featurepilot-key';
export const MAX_EVALUATE_FLAGS = 100;
export const MAX_TARGETING_USERS = 1000;
export const BUCKET_RANGE = 10000; // 0 to 9999 for 0.01% precision
