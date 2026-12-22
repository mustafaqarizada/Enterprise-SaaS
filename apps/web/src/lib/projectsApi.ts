import type {
  ProjectDetail,
  ProjectStatus,
  ProjectSummary,
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from '@nexus/shared';
import { apiFetch } from './apiClient';

export const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'ON_HOLD', label: 'On hold' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'ARCHIVED', label: 'Archived' },
];
export const TASK_STATUSES: { value: TaskStatus; label: string }[] = [
  { value: 'BACKLOG', label: 'Backlog' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'IN_REVIEW', label: 'In review' },
  { value: 'DONE', label: 'Done' },
];
export const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'URGENT', label: 'Urgent' },
  { value: 'HIGH', label: 'High' },
  { value: 'NORMAL', label: 'Normal' },
];

export interface ProjectInput {
  name: string;
  description: string;
  status: ProjectStatus;
  dueDate: string | null;
}
export interface TaskInput {
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  dueDate: string | null;
}

export const projectsApi = {
  list: () => apiFetch<ProjectSummary[]>('/projects'),
  get: (id: string) => apiFetch<ProjectDetail>(`/projects/${id}`),
  create: (body: ProjectInput) => apiFetch<ProjectSummary>('/projects', { body }),
  update: (id: string, body: Partial<ProjectInput>) =>
    apiFetch<ProjectSummary>(`/projects/${id}`, { method: 'PATCH', body }),
  remove: (id: string) => apiFetch<void>(`/projects/${id}`, { method: 'DELETE' }),
  addTask: (projectId: string, body: TaskInput) =>
    apiFetch<ProjectTask>(`/projects/${projectId}/tasks`, { body }),
  updateTask: (id: string, body: Partial<TaskInput>) =>
    apiFetch<ProjectTask>(`/tasks/${id}`, { method: 'PATCH', body }),
  removeTask: (id: string) => apiFetch<void>(`/tasks/${id}`, { method: 'DELETE' }),
};

/** "2027-03-31" -> "Mar 31, 2027", without time-zone shifting. */
export const formatDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
