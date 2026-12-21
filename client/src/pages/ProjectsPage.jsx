import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Flag,
  FolderKanban,
  KeyRound,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { getApiErrorMessage, projectsApi } from '../api/client.js';
import { Badge } from '../components/common/Badge.jsx';
import { Button } from '../components/common/Button.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { CopyButton } from '../components/common/CopyButton.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { EmptyState, ErrorState, LoadingState } from '../components/common/States.jsx';
import { useToast } from '../hooks/useToast.jsx';
import { ENVIRONMENTS, formatDateTime } from '../utils/constants.js';

const projectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Project name must be at least 2 characters')
    .max(80, 'Project name must be at most 80 characters'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]*$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    .optional(),
  description: z.string().trim().max(500).optional(),
});

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const toast = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [createdKeysModal, setCreatedKeysModal] = useState(null); // { project, apiKeys }
  const [deleteTarget, setDeleteTarget] = useState(null);

  const { data: projects, isLoading, error, refetch } = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: { name: '', slug: '', description: '' },
  });

  const createMutation = useMutation({
    mutationFn: projectsApi.create,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setIsFormOpen(false);
      reset();
      setCreatedKeysModal(data);
      toast.success(`Project "${data.project.name}" created`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => projectsApi.update(id, payload),
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setIsFormOpen(false);
      setEditingProject(null);
      reset();
      toast.success(`Project "${project.name}" updated`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: projectsApi.remove,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDeleteTarget(null);
      toast.success('Project deleted');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err));
      setDeleteTarget(null);
    },
  });

  const openCreateModal = () => {
    setEditingProject(null);
    reset({ name: '', slug: '', description: '' });
    setIsFormOpen(true);
  };

  const openEditModal = (project) => {
    setEditingProject(project);
    reset({
      name: project.name,
      slug: project.slug,
      description: project.description || '',
    });
    setIsFormOpen(true);
  };

  const onSubmit = (values) => {
    if (editingProject) {
      updateMutation.mutate({
        id: editingProject.id,
        payload: { name: values.name, description: values.description || '' },
      });
    } else {
      createMutation.mutate({
        name: values.name,
        slug: values.slug || undefined,
        description: values.description || '',
      });
    }
  };

  if (isLoading) return <LoadingState label="Loading projects..." />;
  if (error) {
    return (
      <ErrorState
        title="Unable to load projects"
        message={getApiErrorMessage(error)}
        onRetry={refetch}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage applications and their isolated Development, Staging, and Production keys.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Create Project
        </Button>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project to receive environment-specific API keys and start shipping flags safely."
          action={
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" />
              Create Project
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((project) => (
            <div
              key={project.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 truncate">
                    {project.name}
                  </h2>
                  <p className="code-text text-xs text-slate-500 mt-0.5">{project.slug}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(project)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                    aria-label={`Edit ${project.name}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(project)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                    aria-label={`Delete ${project.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-sm text-slate-600 line-clamp-2 min-h-[2.5rem]">
                {project.description || 'No description provided.'}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge tone="indigo">{project.stats.totalFlags} total flags</Badge>
                <Badge tone="sky">DEV {project.stats.enabledByEnvironment.development}</Badge>
                <Badge tone="amber">STG {project.stats.enabledByEnvironment.staging}</Badge>
                <Badge tone="emerald">PRD {project.stats.enabledByEnvironment.production}</Badge>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400">
                <span>Created {formatDateTime(project.createdAt)}</span>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/api-keys?projectId=${project.id}`}
                    className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-indigo-600"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Keys
                  </Link>
                  <Link
                    to={`/flags?projectId=${project.id}`}
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Open Flags
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingProject(null);
        }}
        title={editingProject ? 'Edit Project' : 'Create Project'}
        description={
          editingProject
            ? 'Update project details.'
            : 'Three environment-specific API keys will be generated automatically.'
        }
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="project-name" className="block text-sm font-medium text-slate-700">
              Project name
            </label>
            <input
              id="project-name"
              type="text"
              placeholder="e.g. Commerce App"
              {...register('name')}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
          </div>

          {!editingProject && (
            <div>
              <label htmlFor="project-slug" className="block text-sm font-medium text-slate-700">
                Slug <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="project-slug"
                type="text"
                placeholder="commerce-app"
                {...register('slug')}
                className="code-text mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              {errors.slug && <p className="mt-1 text-xs text-rose-600">{errors.slug.message}</p>}
            </div>
          )}

          <div>
            <label htmlFor="project-desc" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="project-desc"
              rows={3}
              placeholder="What application or service uses these feature flags?"
              {...register('description')}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsFormOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {editingProject ? 'Save changes' : 'Create Project'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* One-time API Keys Modal */}
      <Modal
        isOpen={Boolean(createdKeysModal)}
        onClose={() => setCreatedKeysModal(null)}
        title="Save your environment API keys"
        description={
          createdKeysModal
            ? `Generated for "${createdKeysModal.project.name}".`
            : ''
        }
        maxWidth="max-w-xl"
      >
        {createdKeysModal && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <p>
                <strong>Copy these keys now.</strong> Only SHA-256 hashes are stored in MongoDB, so
                plaintext keys cannot be retrieved again. If you lose a key, you must rotate it.
              </p>
            </div>

            <div className="space-y-3">
              {ENVIRONMENTS.map((env) => {
                const keyValue = createdKeysModal.apiKeys[env.key];
                return (
                  <div
                    key={env.key}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        {env.label}
                      </span>
                      <CopyButton value={keyValue} label={env.label} />
                    </div>
                    <code className="code-text block break-all text-slate-900 select-all">
                      {keyValue}
                    </code>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <Button onClick={() => setCreatedKeysModal(null)}>I have saved these keys</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        title="Delete project?"
        description={
          deleteTarget
            ? `This will permanently remove "${deleteTarget.name}". Projects that still contain feature flags cannot be deleted until their flags are removed. Historical audit logs are preserved.`
            : ''
        }
        confirmLabel="Delete project"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
