export const ENVIRONMENTS = [
  { key: 'development', label: 'Development', short: 'DEV', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  { key: 'staging', label: 'Staging', short: 'STG', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  { key: 'production', label: 'Production', short: 'PRD', badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
];

export const ENVIRONMENT_MAP = Object.fromEntries(
  ENVIRONMENTS.map((env) => [env.key, env])
);

export const REASON_LABELS = {
  flag_not_found: 'Flag not found',
  flag_disabled: 'Flag disabled',
  user_excluded: 'User excluded',
  user_included: 'User included',
  percentage_rollout: 'Percentage rollout',
};

export const ACTION_LABELS = {
  'project.created': 'Project created',
  'project.updated': 'Project updated',
  'project.deleted': 'Project deleted',
  'api_key.rotated': 'API key rotated',
  'flag.created': 'Flag created',
  'flag.updated': 'Flag updated',
  'flag.deleted': 'Flag deleted',
  'flag.rollout_updated': 'Rollout updated',
  'flag.targeting_updated': 'Targeting updated',
};

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return formatDateTime(value);
}

export function parseCsvList(input) {
  if (!input) return [];
  if (Array.isArray(input)) return input;
  return [...new Set(
    String(input)
      .split(/[\n,]+/)
      .map((item) => item.trim())
      .filter(Boolean)
  )];
}
