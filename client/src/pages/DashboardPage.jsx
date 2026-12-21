import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Activity,
  ArrowRight,
  Flag,
  FolderKanban,
  Power,
  Plus,
} from 'lucide-react';
import { dashboardApi, getApiErrorMessage } from '../api/client.js';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { ACTION_LABELS, formatRelativeTime } from '../utils/constants.js';

export function DashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: dashboardApi.getSummary,
  });

  if (isLoading) return <LoadingState label="Loading dashboard metrics..." />;
  if (error) {
    return (
      <ErrorState
        title="Unable to load dashboard"
        message={getApiErrorMessage(error)}
        onRetry={refetch}
      />
    );
  }

  const { totals, environments, projects, recentActivity } = data;

  const statCards = [
    {
      label: 'Total Projects',
      value: totals.projects,
      icon: FolderKanban,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Feature Flags',
      value: totals.flags,
      icon: Flag,
      tone: 'bg-slate-100 text-slate-700',
    },
    {
      label: 'Enabled Flags',
      value: totals.enabledFlags,
      icon: Power,
      tone: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Live overview of projects, rollout coverage, and recent release activity.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/playground">
            <Button variant="secondary">Open Playground</Button>
          </Link>
          <Link to="/projects">
            <Button>
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">{card.label}</p>
                <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Environment overview chart + recent activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Environment Overview</h2>
              <p className="text-xs text-slate-500">
                Enabled vs. disabled flags across environments
              </p>
            </div>
          </div>

          {totals.flags === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Create your first feature flag to see environment distribution.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={environments} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="enabledFlags" name="Enabled" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="disabledFlags" name="Disabled" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4">
            {environments.map((env) => (
              <div key={env.environment} className="rounded-lg bg-slate-50 px-3 py-2">
                <p className="text-xs font-medium text-slate-500">{env.label}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {env.enabledFlags} enabled
                </p>
                <p className="text-xs text-slate-500">Avg rollout: {env.averageRollout}%</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
            <Link
              to="/audit-logs"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              View all
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {recentActivity.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center text-sm text-slate-500">
              <Activity className="h-6 w-6 text-slate-300 mb-2" />
              No activity recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 -mx-2">
              {recentActivity.slice(0, 6).map((item) => (
                <li key={item.id} className="px-2 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">
                        {ACTION_LABELS[item.action] || item.action}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                        {item.description}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Projects list */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900">Projects</h2>
          <Link
            to="/projects"
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
          >
            Manage projects
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderKanban}
            title="No projects yet"
            description="Create a project to generate environment-specific API keys and manage feature flags."
            action={
              <Link to="/projects">
                <Button size="sm">Create Project</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Link
                key={project.id}
                to={`/flags?projectId=${project.id}`}
                className="group rounded-lg border border-slate-200 p-4 hover:border-indigo-300 hover:bg-indigo-50/20 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 group-hover:text-indigo-700">
                      {project.name}
                    </h3>
                    <p className="code-text text-xs text-slate-500 mt-0.5">{project.slug}</p>
                  </div>
                  <Badge tone="slate">{project.stats.totalFlags} flags</Badge>
                </div>
                <div className="mt-3 flex items-center gap-3 text-xs text-slate-500">
                  <span>DEV: {project.stats.enabledByEnvironment.development}</span>
                  <span>STG: {project.stats.enabledByEnvironment.staging}</span>
                  <span>PRD: {project.stats.enabledByEnvironment.production}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
