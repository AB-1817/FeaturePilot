import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { CheckCircle2, FlaskConical, Play, XCircle } from 'lucide-react';
import { getApiErrorMessage, projectsApi } from '../api/client.js';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { EmptyState, LoadingState } from '../components/common/States.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { ENVIRONMENTS, REASON_LABELS, parseCsvList } from '../utils/constants.js';

export function PlaygroundPage() {
  const toast = useToast();
  const [projectId, setProjectId] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [userId, setUserId] = useState('user_1024');
  const [flagKeysText, setFlagKeysText] = useState('');
  const [result, setResult] = useState(null);

  const { data: projects, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  useEffect(() => {
    if (!projectId && projects?.length > 0) {
      setProjectId(projects[0].id);
    }
  }, [projects, projectId]);

  const evalMutation = useMutation({
    mutationFn: ({ id, payload }) => projectsApi.evaluate(id, payload),
    onSuccess: (data) => {
      setResult(data);
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
    },
  });

  const handleEvaluate = (e) => {
    e.preventDefault();
    if (!projectId) {
      toast.error('Select a project first');
      return;
    }
    if (!userId.trim()) {
      toast.error('Enter a user ID to evaluate');
      return;
    }

    const flagKeys = parseCsvList(flagKeysText);
    evalMutation.mutate({
      id: projectId,
      payload: {
        environment,
        userId: userId.trim(),
        flagKeys: flagKeys.length > 0 ? flagKeys : undefined,
      },
    });
  };

  if (isLoading) return <LoadingState label="Loading projects..." />;

  if (!projects || projects.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Evaluation Playground
        </h1>
        <EmptyState
          icon={FlaskConical}
          title="No projects available"
          description="Create a project and at least one feature flag to simulate deterministic evaluations."
          action={
            <Link to="/projects">
              <Button>Go to Projects</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const evaluatedEntries = result ? Object.entries(result.flags || {}) : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Evaluation Playground
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Simulate exact feature flag decisions using the same deterministic SHA-256 engine as the
          public evaluation API.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <form
          onSubmit={handleEvaluate}
          className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 h-fit"
        >
          <div>
            <label htmlFor="pg-project" className="block text-sm font-medium text-slate-700">
              Project
            </label>
            <select
              id="pg-project"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setResult(null);
              }}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pg-env" className="block text-sm font-medium text-slate-700">
              Environment
            </label>
            <select
              id="pg-env"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {ENVIRONMENTS.map((env) => (
                <option key={env.key} value={env.key}>
                  {env.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pg-user" className="block text-sm font-medium text-slate-700">
              Test User ID
            </label>
            <input
              id="pg-user"
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="user_1024"
              className="code-text mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="pg-keys" className="block text-sm font-medium text-slate-700">
              Specific flag keys{' '}
              <span className="text-slate-400 font-normal">(optional, comma-separated)</span>
            </label>
            <input
              id="pg-keys"
              type="text"
              value={flagKeysText}
              onChange={(e) => setFlagKeysText(e.target.value)}
              placeholder="ai_recommendations, dark_mode"
              className="code-text mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <p className="mt-1 text-xs text-slate-400">
              Leave blank to evaluate all flags in the project.
            </p>
          </div>

          <Button type="submit" isLoading={evalMutation.isPending} className="w-full">
            <Play className="h-4 w-4" />
            Evaluate Flags
          </Button>
        </form>

        <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Evaluation Results</h2>

          {!result ? (
            <div className="py-16 text-center text-sm text-slate-500">
              <FlaskConical className="mx-auto h-8 w-8 text-slate-300 mb-3" />
              Run an evaluation to inspect deterministic decisions and reasons for a user.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 border border-slate-100">
                <span>
                  Project: <strong className="code-text text-slate-900">{result.project}</strong>
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  Environment: <strong className="capitalize text-slate-900">{result.environment}</strong>
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  User: <strong className="code-text text-slate-900">{result.userId}</strong>
                </span>
              </div>

              {evaluatedEntries.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No feature flags found for this project.
                </p>
              ) : (
                <div className="space-y-3">
                  {evaluatedEntries.map(([flagKey, decision]) => (
                    <div
                      key={flagKey}
                      className={`flex items-center justify-between rounded-lg border px-4 py-3 ${
                        decision.enabled
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {decision.enabled ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="h-5 w-5 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <code className="code-text font-semibold text-slate-900">
                            {flagKey}
                          </code>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Reason: {REASON_LABELS[decision.reason] || decision.reason}
                          </p>
                        </div>
                      </div>
                      <Badge tone={decision.enabled ? 'emerald' : 'slate'}>
                        {decision.enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
