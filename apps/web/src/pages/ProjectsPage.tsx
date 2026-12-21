import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import type {
  ProjectStatus,
  ProjectSummary,
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from '@nexus/shared';
import { useSession } from '../auth/AuthProvider';
import { useCan } from '../auth/useCan';
import { FormError, SubmitButton, TextField, describeError } from '../auth/formParts';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { ModalShell } from '../components/ui/SharedPrimitives';
import {
  PRIORITIES,
  PROJECT_STATUSES,
  TASK_STATUSES,
  formatDay,
  projectsApi,
} from '../lib/projectsApi';
import type { ProjectInput, TaskInput } from '../lib/projectsApi';
import { teamApi } from '../lib/teamApi';
import type { ToastType } from '../types';

type Toast = (message: string, type?: ToastType) => void;

const fieldClass =
  'w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25';
const PRIORITY_STYLE: Record<TaskPriority, string> = {
  URGENT: 'bg-error-container text-on-error-container',
  HIGH: 'bg-amber-100 text-amber-800',
  NORMAL: 'bg-surface-container text-on-surface-variant',
};
const label = <T extends string>(list: { value: T; label: string }[], v: T) =>
  list.find((x) => x.value === v)?.label ?? v;

export function ProjectsPage({ onShowToast }: { onShowToast: Toast }) {
  const session = useSession();
  const canRead = useCan('projects:read');
  const canWrite = useCan('projects:write');
  const qc = useQueryClient();
  const tenantKey = session.activeTenantId;

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [projectForm, setProjectForm] = useState<{ editing: ProjectSummary | null } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ProjectSummary | null>(null);

  const list = useQuery({
    queryKey: ['projects', tenantKey, 'list'],
    queryFn: projectsApi.list,
    enabled: canRead,
  });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['projects', tenantKey] });
  const refreshAudit = () => void qc.invalidateQueries({ queryKey: ['audit'] });

  const remove = useMutation({
    mutationFn: (id: string) => projectsApi.remove(id),
    onSuccess: (_d, id) => {
      onShowToast('Project deleted', 'success');
      if (selectedId === id) setSelectedId(null);
      setConfirmDelete(null);
      refresh();
      refreshAudit();
    },
    onError: (err) => onShowToast(describeError(err).message, 'error'),
  });

  if (!canRead) {
    return (
      <div className="space-y-2">
        <h1 className="text-headline-lg font-semibold">Projects</h1>
        <p role="alert" className="text-body-md text-on-surface-variant">
          You need the projects:read permission to see this page.
        </p>
      </div>
    );
  }

  const projects = list.data ?? [];
  const activeId = projects.some((p) => p.id === selectedId)
    ? selectedId
    : (projects[0]?.id ?? null);

  return (
    <div className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-semibold">Projects</h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Plan work, assign it to your team and watch it move to done.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={() => setProjectForm({ editing: null })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 py-2.5 text-label-md font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> New project
          </button>
        ) : null}
      </div>

      {list.isPending ? (
        <LoadingRows />
      ) : list.isError ? (
        <ErrorPanel message={describeError(list.error).message} onRetry={() => list.refetch()} />
      ) : projects.length === 0 ? (
        <EmptyPanel title="No projects yet">
          {canWrite ? 'Create your first project to start planning.' : null}
        </EmptyPanel>
      ) : (
        <div className="grid lg:grid-cols-[18rem_1fr] gap-space-lg items-start">
          <nav aria-label="Projects" className="space-y-2">
            {projects.map((p) => {
              const pct = p.taskCount ? Math.round((p.doneCount / p.taskCount) * 100) : 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={p.id === activeId}
                  onClick={() => setSelectedId(p.id)}
                  className={`w-full text-left rounded-2xl border p-4 cursor-pointer ${
                    p.id === activeId
                      ? 'border-primary bg-primary/5'
                      : 'border-surface-container bg-surface-container-lowest hover:bg-surface-container-low'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-body-md font-semibold break-words">{p.name}</span>
                    <span className="text-label-sm text-on-surface-variant shrink-0">
                      {label(PROJECT_STATUSES, p.status)}
                    </span>
                  </span>
                  <span
                    role="progressbar"
                    aria-label={`${p.name} progress`}
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="block h-1.5 rounded-full bg-surface-container mt-3 overflow-hidden"
                  >
                    <span className="block h-full bg-primary" style={{ width: `${pct}%` }} />
                  </span>
                  <span className="block text-label-sm text-on-surface-variant mt-1.5">
                    {p.doneCount} of {p.taskCount} tasks done
                    {p.dueDate ? ` · due ${formatDay(p.dueDate)}` : ''}
                  </span>
                </button>
              );
            })}
          </nav>

          {activeId ? (
            <ProjectBoard
              key={activeId}
              id={activeId}
              canWrite={canWrite}
              onEdit={(p) => setProjectForm({ editing: p })}
              onDelete={setConfirmDelete}
              onShowToast={onShowToast}
            />
          ) : null}
        </div>
      )}

      <ProjectForm
        key={projectForm?.editing?.id ?? 'new'}
        state={projectForm}
        onClose={() => setProjectForm(null)}
        onSaved={(p, created) => {
          setProjectForm(null);
          setSelectedId(p.id);
          onShowToast(created ? 'Project created' : 'Project updated', 'success');
          refresh();
          refreshAudit();
        }}
      />

      <ModalShell
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete project?"
        subtitle={`${confirmDelete?.name ?? ''} and all of its tasks will be permanently deleted.`}
        maxWidth="max-w-md"
      >
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setConfirmDelete(null)}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton
            type="button"
            variant="danger"
            busy={remove.isPending}
            onClick={() => confirmDelete && remove.mutate(confirmDelete.id)}
          >
            Delete project
          </SubmitButton>
        </div>
      </ModalShell>
    </div>
  );
}

function ProjectBoard({
  id,
  canWrite,
  onEdit,
  onDelete,
  onShowToast,
}: {
  id: string;
  canWrite: boolean;
  onEdit: (p: ProjectSummary) => void;
  onDelete: (p: ProjectSummary) => void;
  onShowToast: Toast;
}) {
  const session = useSession();
  const qc = useQueryClient();
  const key = ['projects', session.activeTenantId, 'detail', id];
  const q = useQuery({ queryKey: key, queryFn: () => projectsApi.get(id) });
  const [taskForm, setTaskForm] = useState<{ editing: ProjectTask | null } | null>(null);

  const refresh = () =>
    void qc.invalidateQueries({ queryKey: ['projects', session.activeTenantId] });
  const onError = (err: unknown) => onShowToast(describeError(err).message, 'error');

  const move = useMutation({
    mutationFn: (v: { taskId: string; status: TaskStatus }) =>
      projectsApi.updateTask(v.taskId, { status: v.status }),
    onSuccess: refresh,
    onError,
  });
  const removeTask = useMutation({
    mutationFn: (taskId: string) => projectsApi.removeTask(taskId),
    onSuccess: () => {
      onShowToast('Task deleted', 'success');
      refresh();
    },
    onError,
  });

  if (q.isPending) return <LoadingRows rows={4} />;
  if (q.isError)
    return <ErrorPanel message={describeError(q.error).message} onRetry={() => q.refetch()} />;
  const p = q.data;

  return (
    <section aria-label={`Board for ${p.name}`} className="space-y-4 min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-headline-md font-semibold break-words">{p.name}</h2>
          {p.description ? (
            <p className="text-body-sm text-on-surface-variant mt-1 whitespace-pre-wrap break-words">
              {p.description}
            </p>
          ) : null}
        </div>
        {canWrite ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setTaskForm({ editing: null })}
              className="inline-flex items-center gap-1 rounded-xl bg-primary text-on-primary px-3 py-2 text-label-md font-semibold hover:opacity-90 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" /> Add task
            </button>
            <button
              type="button"
              aria-label="Edit project"
              onClick={() => onEdit(p)}
              className="p-2 rounded-lg hover:bg-surface-container cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Delete project"
              onClick={() => onDelete(p)}
              className="p-2 rounded-lg hover:bg-error-container text-error cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : null}
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {TASK_STATUSES.map((col) => {
          const tasks = p.tasks.filter((t) => t.status === col.value);
          return (
            <section
              key={col.value}
              aria-label={col.label}
              className="rounded-2xl bg-surface-container-low p-3 space-y-2 min-h-24"
            >
              <h3 className="text-label-md font-semibold flex justify-between">
                {col.label}
                <span className="text-on-surface-variant font-normal">{tasks.length}</span>
              </h3>
              {tasks.map((t) => (
                <article
                  key={t.id}
                  className="bg-surface-container-lowest border border-surface-container rounded-xl p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-body-sm font-semibold break-words">{t.title}</p>
                    {canWrite ? (
                      <span className="flex shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit ${t.title}`}
                          onClick={() => setTaskForm({ editing: t })}
                          className="p-1 rounded hover:bg-surface-container cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${t.title}`}
                          onClick={() => removeTask.mutate(t.id)}
                          className="p-1 rounded hover:bg-error-container text-error cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-label-sm">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${PRIORITY_STYLE[t.priority]}`}
                    >
                      {label(PRIORITIES, t.priority)}
                    </span>
                    {t.dueDate ? (
                      <span className="inline-flex items-center gap-1 text-on-surface-variant">
                        <CalendarDays className="w-3 h-3" aria-hidden="true" />
                        {formatDay(t.dueDate)}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-label-sm text-on-surface-variant">
                    {t.assigneeName ?? 'Unassigned'}
                  </p>
                  {canWrite ? (
                    <select
                      aria-label={`Status of ${t.title}`}
                      value={t.status}
                      onChange={(e) =>
                        move.mutate({ taskId: t.id, status: e.target.value as TaskStatus })
                      }
                      className="w-full rounded-lg border border-outline-variant bg-transparent px-2 py-1 text-label-sm"
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </article>
              ))}
            </section>
          );
        })}
      </div>

      <TaskForm
        key={taskForm?.editing?.id ?? 'new'}
        state={taskForm}
        projectId={id}
        onClose={() => setTaskForm(null)}
        onSaved={(created) => {
          setTaskForm(null);
          onShowToast(created ? 'Task added' : 'Task updated', 'success');
          refresh();
        }}
      />
    </section>
  );
}

function ProjectForm({
  state,
  onClose,
  onSaved,
}: {
  state: { editing: ProjectSummary | null } | null;
  onClose: () => void;
  onSaved: (p: ProjectSummary, created: boolean) => void;
}) {
  const editing = state?.editing ?? null;
  const [values, setValues] = useState<ProjectInput>({
    name: editing?.name ?? '',
    description: editing?.description ?? '',
    status: editing?.status ?? 'ACTIVE',
    dueDate: editing?.dueDate ?? null,
  });
  const [error, setError] = useState<{ message: string; fields: Record<string, string> } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: () =>
      editing ? projectsApi.update(editing.id, values) : projectsApi.create(values),
    onSuccess: (p) => onSaved(p, !editing),
    onError: (err) => setError(describeError(err)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    save.mutate();
  };

  return (
    <ModalShell
      open={!!state}
      onClose={onClose}
      title={editing ? 'Edit project' : 'New project'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && Object.keys(error.fields).length === 0 ? (
          <FormError message={error.message} />
        ) : null}
        <TextField
          label="Name"
          value={values.name}
          onChange={(e) => setValues({ ...values, name: e.target.value })}
          error={error?.fields.name}
          required
        />
        <label className="block">
          <span className="block text-label-md font-semibold mb-1.5">Description</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={values.description}
            onChange={(e) => setValues({ ...values, description: e.target.value })}
            className={fieldClass}
          />
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Status</span>
            <select
              value={values.status}
              onChange={(e) => setValues({ ...values, status: e.target.value as ProjectStatus })}
              className={fieldClass}
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="Due date"
            type="date"
            value={values.dueDate ?? ''}
            onChange={(e) => setValues({ ...values, dueDate: e.target.value || null })}
            error={error?.fields.dueDate}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton busy={save.isPending} disabled={values.name.trim().length < 2}>
            {editing ? 'Save changes' : 'Create project'}
          </SubmitButton>
        </div>
      </form>
    </ModalShell>
  );
}

function TaskForm({
  state,
  projectId,
  onClose,
  onSaved,
}: {
  state: { editing: ProjectTask | null } | null;
  projectId: string;
  onClose: () => void;
  onSaved: (created: boolean) => void;
}) {
  const session = useSession();
  const canSeeUsers = useCan('users:read');
  const editing = state?.editing ?? null;
  const people = useQuery({
    queryKey: ['assignees', session.activeTenantId],
    queryFn: () => teamApi.members({ status: 'ACTIVE', limit: 100, offset: 0 }),
    enabled: canSeeUsers && !!state,
  });
  const [values, setValues] = useState<TaskInput>({
    title: editing?.title ?? '',
    description: editing?.description ?? '',
    status: editing?.status ?? 'BACKLOG',
    priority: editing?.priority ?? 'NORMAL',
    assigneeId: editing?.assigneeId ?? null,
    dueDate: editing?.dueDate ?? null,
  });
  const [error, setError] = useState<{ message: string; fields: Record<string, string> } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: () =>
      editing ? projectsApi.updateTask(editing.id, values) : projectsApi.addTask(projectId, values),
    onSuccess: () => onSaved(!editing),
    onError: (err) => setError(describeError(err)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    save.mutate();
  };

  return (
    <ModalShell
      open={!!state}
      onClose={onClose}
      title={editing ? 'Edit task' : 'Add task'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && Object.keys(error.fields).length === 0 ? (
          <FormError message={error.message} />
        ) : null}
        <TextField
          label="Title"
          value={values.title}
          onChange={(e) => setValues({ ...values, title: e.target.value })}
          error={error?.fields.title}
          required
        />
        <label className="block">
          <span className="block text-label-md font-semibold mb-1.5">Description</span>
          <textarea
            rows={3}
            maxLength={4000}
            value={values.description}
            onChange={(e) => setValues({ ...values, description: e.target.value })}
            className={fieldClass}
          />
        </label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Status</span>
            <select
              value={values.status}
              onChange={(e) => setValues({ ...values, status: e.target.value as TaskStatus })}
              className={fieldClass}
            >
              {TASK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Priority</span>
            <select
              value={values.priority}
              onChange={(e) => setValues({ ...values, priority: e.target.value as TaskPriority })}
              className={fieldClass}
            >
              {PRIORITIES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {canSeeUsers ? (
            <label className="block">
              <span className="block text-label-md font-semibold mb-1.5">Assignee</span>
              <select
                value={values.assigneeId ?? ''}
                onChange={(e) => setValues({ ...values, assigneeId: e.target.value || null })}
                className={fieldClass}
              >
                <option value="">Unassigned</option>
                {(people.data?.items ?? []).map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <TextField
            label="Due date"
            type="date"
            value={values.dueDate ?? ''}
            onChange={(e) => setValues({ ...values, dueDate: e.target.value || null })}
            error={error?.fields.dueDate}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton busy={save.isPending} disabled={!values.title.trim()}>
            {editing ? 'Save changes' : 'Add task'}
          </SubmitButton>
        </div>
      </form>
    </ModalShell>
  );
}
