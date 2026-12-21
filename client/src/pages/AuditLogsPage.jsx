import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Activity, ChevronDown, ChevronUp } from 'lucide-react';
import { getApiErrorMessage, projectsApi } from '../api/client.js';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { ACTION_LABELS, formatDateTime } from '../utils/constants.js';

export function AuditLogsPage() {
  const [projectId, setProjectId] = useState('');
  const [entityType, setEntityType] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const { data: projects, isLoading: loadingProjects } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  useEffect(() => {
    if (!projectId && projects?.length > 0) {
      setProjectId(projects[0].id);
    }
  }, [projects, projectId]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['audit-logs', projectId, entityType],
    queryFn: () =>
      projectsApi.getAuditLogs(projectId, {
        entityType: entityType || undefined,
        limit: 50,
      }),
    enabled: Boolean(projectId),
  });

  if (loadingProjects) return <LoadingState label="Loading projects..." />;

  if (!projects || projects.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Audit Logs</h1>
        <EmptyState
          icon={Activity}
          title="No projects available"
          description="Audit logs track every change inside a project. Create a project to get started."
          action={
            <Link to="/projects">
              <Button>Go to Projects</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const logs = data?.items ?? [];

  const toneForAction = (action) => {
    if (action.includes('deleted')) return 'rose';
    if (action.includes('rotated')) return 'amber';
    if (action.includes('created')) return 'emerald';
    return 'indigo';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Audit Logs</h1>
        <p className="mt-1 text-sm text-slate-500">
          Immutable trail of configuration changes, rollout updates, and API key rotations.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <select
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          aria-label="Select project"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:w-64 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          aria-label="Filter by resource type"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:w-48 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">All resources</option>
          <option value="feature_flag">Feature flags</option>
          <option value="project">Project</option>
          <option value="api_key">API keys</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingState label="Loading audit logs..." />
      ) : error ? (
        <ErrorState
          title="Unable to load audit logs"
          message={getApiErrorMessage(error)}
          onRetry={refetch}
        />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No audit events found"
          description="Configuration changes and key rotations will appear here automatically."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <ul className="divide-y divide-slate-100">
            {logs.map((log) => {
              const isExpanded = expandedId === log.id;
              return (
                <li key={log.id} className="p-4 hover:bg-slate-50/70 transition">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={toneForAction(log.action)}>
                          {ACTION_LABELS[log.action] || log.action}
                        </Badge>
                        <span className="text-xs text-slate-400 uppercase tracking-wide">
                          {log.entityType.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-sm text-slate-800">{log.description}</p>
                      <p className="text-xs text-slate-500">
                        By{' '}
                        <span className="font-medium text-slate-700">
                          {log.actor?.name || log.actor?.email || 'Admin'}
                        </span>
                        {' · '}
                        {formatDateTime(log.createdAt)}
                      </p>
                    </div>

                    {log.changes && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : log.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 shrink-0 self-start"
                      >
                        {isExpanded ? (
                          <>
                            Hide diff <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            View diff <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {isExpanded && log.changes && (
                    <pre className="code-text mt-3 overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">
                      {JSON.stringify(log.changes, null, 2)}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
