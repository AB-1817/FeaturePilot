import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, Link } from 'react-router-dom';
import { AlertTriangle, KeyRound, RefreshCw, ShieldAlert } from 'lucide-react';
import { getApiErrorMessage, projectsApi } from '../api/client.js';
import { Button } from '../components/common/Button.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { CopyButton } from '../components/common/CopyButton.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { EmptyState, LoadingState } from '../components/common/States.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { ENVIRONMENTS, formatDateTime } from '../utils/constants.js';

export function ApiKeysPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [projectId, setProjectId] = useState(searchParams.get('projectId') || '');
  const [rotateTarget, setRotateTarget] = useState(null);
  const [rotatedKeyModal, setRotatedKeyModal] = useState(null);

  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  useEffect(() => {
    if (!projectId && projects?.length > 0) {
      setProjectId(projects[0].id);
      setSearchParams({ projectId: projects[0].id }, { replace: true });
    }
  }, [projects, projectId, setSearchParams]);

  const rotateMutation = useMutation({
    mutationFn: ({ id, environment }) => projectsApi.rotateKey(id, environment),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['audit-logs', projectId] });
      setRotateTarget(null);
      setRotatedKeyModal(data);
      toast.success(`Rotated ${data.environment} API key`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) return <LoadingState label="Loading API keys..." />;

  if (!projects || projects.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Environment API Keys
        </h1>
        <EmptyState
          icon={KeyRound}
          title="No projects available"
          description="Create a project to generate Development, Staging, and Production API keys."
          action={
            <Link to="/projects">
              <Button>Go to Projects</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const selectedProject = projects.find((p) => p.id === projectId) ?? projects[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Environment API Keys
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage hashed environment keys used in the <code className="code-text">X-FeaturePilot-Key</code> header.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <label htmlFor="key-project" className="text-sm font-medium text-slate-700">
            Project
          </label>
          <select
            id="key-project"
            value={selectedProject.id}
            onChange={(e) => {
              setProjectId(e.target.value);
              setSearchParams({ projectId: e.target.value });
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:w-64 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <p className="text-xs text-slate-500 flex items-center gap-1.5">
          <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" />
          Plaintext keys are shown only once at creation or rotation.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {ENVIRONMENTS.map((env) => {
          const keyMeta = selectedProject.environmentKeys?.[env.key];
          return (
            <div
              key={env.key}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900">{env.label}</h2>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${env.badgeClass}`}
                  >
                    {env.short}
                  </span>
                </div>

                <div className="mt-4 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2.5">
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">
                    Stored Key Prefix
                  </p>
                  <code className="code-text mt-1 block text-slate-900 font-medium">
                    {keyMeta?.prefix || '—'}
                  </code>
                </div>

                <p className="mt-3 text-xs text-slate-500">
                  Last rotated: {formatDateTime(keyMeta?.rotatedAt)}
                </p>
              </div>

              <Button
                variant="secondary"
                size="sm"
                className="mt-5 w-full"
                onClick={() => setRotateTarget(env)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Rotate Key
              </Button>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-900 p-5 text-slate-100">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Public Evaluation Example
        </p>
        <pre className="code-text mt-2 overflow-x-auto text-xs leading-relaxed text-slate-200">
{`curl -X POST http://localhost:5000/api/v1/evaluate \\
  -H "Content-Type: application/json" \\
  -H "X-FeaturePilot-Key: <YOUR_ENVIRONMENT_KEY>" \\
  -d '{"userId": "user_1024", "flagKeys": ["ai_recommendations"]}'`}
        </pre>
      </div>

      <ConfirmDialog
        isOpen={Boolean(rotateTarget)}
        onClose={() => setRotateTarget(null)}
        onConfirm={() =>
          rotateMutation.mutate({
            id: selectedProject.id,
            environment: rotateTarget.key,
          })
        }
        title={`Rotate ${rotateTarget?.label || ''} API key?`}
        description="The current key will be invalidated immediately and any application using it will receive 401 Unauthorized until updated."
        confirmLabel="Rotate key"
        isLoading={rotateMutation.isPending}
      />

      <Modal
        isOpen={Boolean(rotatedKeyModal)}
        onClose={() => setRotatedKeyModal(null)}
        title="New API key generated"
        description={
          rotatedKeyModal
            ? `Environment: ${rotatedKeyModal.environment}`
            : ''
        }
      >
        {rotatedKeyModal && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <p>
                Copy this key now. The previous key is already invalid, and this plaintext value
                cannot be shown again.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  {rotatedKeyModal.environment}
                </span>
                <CopyButton value={rotatedKeyModal.apiKey} label="API key" />
              </div>
              <code className="code-text block break-all text-slate-900 select-all">
                {rotatedKeyModal.apiKey}
              </code>
            </div>

            <div className="flex justify-end">
              <Button onClick={() => setRotatedKeyModal(null)}>Done</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
