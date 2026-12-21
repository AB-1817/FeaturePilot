import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router-dom';
import { Flag, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { flagsApi, getApiErrorMessage, projectsApi } from '../api/client.js';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { FlagFormModal } from '../components/flags/FlagFormModal.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { ENVIRONMENTS, ENVIRONMENT_MAP, formatRelativeTime } from '../utils/constants.js';

export function FlagsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [selectedProjectId, setSelectedProjectId] = useState(searchParams.get('projectId') || '');
  const [environment, setEnvironment] = useState('development');
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFlag, setEditingFlag] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  useEffect(() => {
    if (!selectedProjectId && projects?.length > 0) {
      setSelectedProjectId(projects[0].id);
      setSearchParams({ projectId: projects[0].id }, { replace: true });
    }
  }, [projects, selectedProjectId, setSearchParams]);

  const {
    data: flagsData,
    isLoading: loadingFlags,
    error,
    refetch,
  } = useQuery({
    queryKey: ['flags', selectedProjectId, search],
    queryFn: () =>
      flagsApi.list(selectedProjectId, {
        search: search || undefined,
        limit: 100,
      }),
    enabled: Boolean(selectedProjectId),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => flagsApi.create(selectedProjectId, payload),
    onSuccess: (flag) => {
      queryClient.invalidateQueries({ queryKey: ['flags', selectedProjectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsFormOpen(false);
      toast.success(`Feature flag "${flag.key}" created`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ flagId, payload }) => flagsApi.update(selectedProjectId, flagId, payload),
    onSuccess: (flag) => {
      queryClient.invalidateQueries({ queryKey: ['flags', selectedProjectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsFormOpen(false);
      setEditingFlag(null);
      toast.success(`Feature flag "${flag.key}" updated`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (flagId) => flagsApi.remove(selectedProjectId, flagId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flags', selectedProjectId] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setDeleteTarget(null);
      toast.success('Feature flag deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const handleProjectChange = (projectId) => {
    setSelectedProjectId(projectId);
    setSearchParams({ projectId });
  };

  const handleFormSubmit = (payload) => {
    if (editingFlag) {
      updateMutation.mutate({ flagId: editingFlag.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  if (loadingProjects) return <LoadingState label="Loading projects..." />;

  if (!projects || projects.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Feature Flags</h1>
        <EmptyState
          icon={Flag}
          title="Create a project first"
          description="Feature flags belong to a project. Create a project before adding flags."
          action={
            <Link to="/projects">
              <Button>Go to Projects</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const flags = flagsData?.items ?? [];
  const envMeta = ENVIRONMENT_MAP[environment];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Feature Flags</h1>
          <p className="mt-1 text-sm text-slate-500">
            Control feature availability, rollout percentages, and user targeting per environment.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingFlag(null);
            setIsFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Create Flag
        </Button>
      </div>

      {/* Filters bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center flex-1">
          <div className="sm:w-56">
            <label htmlFor="flag-project-select" className="sr-only">
              Select project
            </label>
            <select
              id="flag-project-select"
              value={selectedProjectId}
              onChange={(e) => handleProjectChange(e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search flags by name or key..."
              className="block w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
          {ENVIRONMENTS.map((env) => (
            <button
              key={env.key}
              type="button"
              onClick={() => setEnvironment(env.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                environment === env.key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {env.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {loadingFlags ? (
        <LoadingState label="Loading feature flags..." />
      ) : error ? (
        <ErrorState
          title="Unable to load feature flags"
          message={getApiErrorMessage(error)}
          onRetry={refetch}
        />
      ) : flags.length === 0 ? (
        <EmptyState
          icon={Flag}
          title={search ? 'No matching feature flags' : 'No feature flags yet'}
          description={
            search
              ? 'Try clearing your search query.'
              : 'Create your first feature flag to manage rollouts across Development, Staging, and Production.'
          }
          action={
            !search && (
              <Button
                onClick={() => {
                  setEditingFlag(null);
                  setIsFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create Flag
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Feature</th>
                  <th className="px-4 py-3">Key</th>
                  <th className="px-4 py-3">Environment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Rollout</th>
                  <th className="px-4 py-3">Updated</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {flags.map((flag) => {
                  const cfg = flag.environments[environment];
                  return (
                    <tr key={flag.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{flag.name}</p>
                        {flag.description && (
                          <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                            {flag.description}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <code className="code-text rounded bg-slate-100 px-1.5 py-0.5 text-slate-800">
                          {flag.key}
                        </code>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${envMeta.badgeClass}`}
                        >
                          {envMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={cfg.enabled ? 'emerald' : 'slate'}>
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              cfg.enabled ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {cfg.enabled ? 'Enabled' : 'Disabled'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 min-w-[110px]">
                          <div className="h-2 flex-1 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                cfg.enabled ? 'bg-indigo-600' : 'bg-slate-300'
                              }`}
                              style={{ width: `${cfg.rolloutPercentage}%` }}
                            />
                          </div>
                          <span className="code-text text-xs text-slate-600 w-9 text-right">
                            {cfg.rolloutPercentage}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatRelativeTime(flag.updatedAt)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingFlag(flag);
                            setIsFormOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 transition"
                          aria-label={`Edit ${flag.key}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(flag)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                          aria-label={`Delete ${flag.key}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <FlagFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingFlag(null);
        }}
        onSubmit={handleFormSubmit}
        initialFlag={editingFlag}
        initialEnv={environment}
        isSubmitting={createMutation.isPending || updateMutation.isPending}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        title="Delete feature flag?"
        description={
          deleteTarget
            ? `This will permanently delete "${deleteTarget.key}" across all environments. Historical audit logs will be preserved.`
            : ''
        }
        confirmLabel="Delete flag"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
