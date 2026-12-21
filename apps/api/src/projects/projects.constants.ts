import type { ProjectStatus, TaskPriority, TaskStatus } from '@nexus/shared';

// `satisfies` keeps these lists in step with the shared types.
export const PROJECT_STATUSES = [
  'ACTIVE',
  'ON_HOLD',
  'COMPLETED',
  'ARCHIVED',
] as const satisfies readonly ProjectStatus[];
export const TASK_STATUSES = [
  'BACKLOG',
  'IN_PROGRESS',
  'IN_REVIEW',
  'DONE',
] as const satisfies readonly TaskStatus[];
export const TASK_PRIORITIES = [
  'URGENT',
  'HIGH',
  'NORMAL',
] as const satisfies readonly TaskPriority[];
