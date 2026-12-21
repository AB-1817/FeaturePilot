import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '../common/Button.jsx';
import { Modal } from '../common/Modal.jsx';
import { ENVIRONMENTS, parseCsvList } from '../../utils/constants.js';

const envFormSchema = z.object({
  enabled: z.boolean(),
  rolloutPercentage: z.coerce
    .number()
    .min(0, 'Must be 0–100')
    .max(100, 'Must be 0–100'),
  includedUserIdsText: z.string().optional(),
  excludedUserIdsText: z.string().optional(),
});

const flagFormSchema = z.object({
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
      'Key must start with a lowercase letter and use only lowercase letters, numbers, and underscores'
    )
    .min(2, 'Feature key must be at least 2 characters')
    .max(64, 'Feature key must be at most 64 characters'),
  description: z.string().trim().max(500).optional(),
  tagsText: z.string().optional(),
  environments: z.object({
    development: envFormSchema,
    staging: envFormSchema,
    production: envFormSchema,
  }),
});

function toDefaultValues(flag) {
  const buildEnv = (envName) => {
    const cfg = flag?.environments?.[envName];
    return {
      enabled: Boolean(cfg?.enabled ?? false),
      rolloutPercentage: Number(cfg?.rolloutPercentage ?? 0),
      includedUserIdsText: (cfg?.includedUserIds ?? []).join(', '),
      excludedUserIdsText: (cfg?.excludedUserIds ?? []).join(', '),
    };
  };

  return {
    name: flag?.name ?? '',
    key: flag?.key ?? '',
    description: flag?.description ?? '',
    tagsText: (flag?.tags ?? []).join(', '),
    environments: {
      development: buildEnv('development'),
      staging: buildEnv('staging'),
      production: buildEnv('production'),
    },
  };
}

export function FlagFormModal({ isOpen, onClose, onSubmit, initialFlag, initialEnv = 'development', isSubmitting }) {
  const [activeEnv, setActiveEnv] = useState(initialEnv);
  const isEditing = Boolean(initialFlag);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(flagFormSchema),
    defaultValues: toDefaultValues(initialFlag),
  });

  useEffect(() => {
    if (isOpen) {
      reset(toDefaultValues(initialFlag));
      setActiveEnv(initialEnv);
    }
  }, [isOpen, initialFlag, initialEnv, reset]);

  const currentEnvEnabled = watch(`environments.${activeEnv}.enabled`);
  const currentEnvRollout = watch(`environments.${activeEnv}.rolloutPercentage`);

  const handleFormSubmit = (values) => {
    const payload = {
      name: values.name,
      description: values.description || '',
      tags: parseCsvList(values.tagsText),
      environments: {},
    };

    if (!isEditing) {
      payload.key = values.key;
    }

    for (const env of ENVIRONMENTS) {
      const cfg = values.environments[env.key];
      payload.environments[env.key] = {
        enabled: Boolean(cfg.enabled),
        rolloutPercentage: Number(cfg.rolloutPercentage),
        includedUserIds: parseCsvList(cfg.includedUserIdsText),
        excludedUserIds: parseCsvList(cfg.excludedUserIdsText),
      };
    }

    onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Flag: ${initialFlag.key}` : 'Create Feature Flag'}
      description="Configure rollout percentages and user targeting independently for each environment."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="flag-name" className="block text-sm font-medium text-slate-700">
              Feature name
            </label>
            <input
              id="flag-name"
              type="text"
              placeholder="e.g. AI Product Recommendations"
              {...register('name')}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="flag-key" className="block text-sm font-medium text-slate-700">
              Feature key
            </label>
            <input
              id="flag-key"
              type="text"
              disabled={isEditing}
              placeholder="ai_recommendations"
              {...register('key')}
              className="code-text mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100 disabled:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.key && <p className="mt-1 text-xs text-rose-600">{errors.key.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="flag-desc" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <input
              id="flag-desc"
              type="text"
              placeholder="Short explanation of the feature"
              {...register('description')}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="flag-tags" className="block text-sm font-medium text-slate-700">
              Tags <span className="text-slate-400 font-normal">(comma-separated)</span>
            </label>
            <input
              id="flag-tags"
              type="text"
              placeholder="ai, checkout, beta"
              {...register('tagsText')}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        {/* Environment configuration tabs */}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex border-b border-slate-200 bg-slate-50" role="tablist">
            {ENVIRONMENTS.map((env) => {
              const isSelected = activeEnv === env.key;
              const isEnabled = watch(`environments.${env.key}.enabled`);
              return (
                <button
                  key={env.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveEnv(env.key)}
                  className={`flex-1 px-4 py-2.5 text-sm font-medium flex items-center justify-center gap-2 border-b-2 transition ${
                    isSelected
                      ? 'border-indigo-600 bg-white text-indigo-700'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>{env.label}</span>
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                    title={isEnabled ? 'Enabled' : 'Disabled'}
                  />
                </button>
              );
            })}
          </div>

          <div className="p-4 space-y-4 bg-white">
            {/* Enable toggle */}
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 border border-slate-100">
              <div>
                <p className="text-sm font-medium text-slate-900">
                  Enable in {ENVIRONMENTS.find((e) => e.key === activeEnv)?.label}
                </p>
                <p className="text-xs text-slate-500">
                  When disabled, all users receive false regardless of targeting rules.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(currentEnvEnabled)}
                onClick={() =>
                  setValue(`environments.${activeEnv}.enabled`, !currentEnvEnabled, {
                    shouldDirty: true,
                  })
                }
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  currentEnvEnabled ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    currentEnvEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Rollout slider */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor={`rollout-${activeEnv}`}
                  className="text-sm font-medium text-slate-700"
                >
                  Rollout percentage
                </label>
                <span className="code-text rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                  {Number(currentEnvRollout ?? 0)}%
                </span>
              </div>
              <input
                id={`rollout-${activeEnv}`}
                type="range"
                min="0"
                max="100"
                step="1"
                value={Number(currentEnvRollout ?? 0)}
                onChange={(e) =>
                  setValue(`environments.${activeEnv}.rolloutPercentage`, Number(e.target.value), {
                    shouldValidate: true,
                  })
                }
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>0%</span>
                <span>25%</span>
                <span>50%</span>
                <span>75%</span>
                <span>100%</span>
              </div>
            </div>

            {/* Targeting lists */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor={`included-${activeEnv}`}
                  className="block text-sm font-medium text-slate-700"
                >
                  Included user IDs
                </label>
                <textarea
                  id={`included-${activeEnv}`}
                  rows={2}
                  placeholder="user_101, vip_42"
                  {...register(`environments.${activeEnv}.includedUserIdsText`)}
                  className="code-text mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Always enabled (when flag is on), unless also excluded.
                </p>
              </div>

              <div>
                <label
                  htmlFor={`excluded-${activeEnv}`}
                  className="block text-sm font-medium text-slate-700"
                >
                  Excluded user IDs
                </label>
                <textarea
                  id={`excluded-${activeEnv}`}
                  rows={2}
                  placeholder="blocked_user_1"
                  {...register(`environments.${activeEnv}.excludedUserIdsText`)}
                  className="code-text mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Highest precedence — always disabled.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isSubmitting}>
            {isEditing ? 'Save changes' : 'Create Flag'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
