import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ProjectDetail,
  ProjectStatus,
  ProjectSummary,
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from '@nexus/shared';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Tx } from '../prisma/prisma.service.js';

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

/** "YYYY-MM-DD" <-> the Date column. Dates are calendar days, never shifted by time zones. */
const toDate = (s: string | null | undefined) =>
  s === undefined ? undefined : s === null ? null : new Date(`${s}T00:00:00.000Z`);
const fromDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

const toTask = (t: {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  assigneeId: string | null;
  assignee: { name: string } | null;
  dueDate: Date | null;
  createdAt: Date;
}): ProjectTask => ({
  id: t.id,
  projectId: t.projectId,
  title: t.title,
  description: t.description,
  status: t.status as TaskStatus,
  priority: t.priority as TaskPriority,
  assigneeId: t.assigneeId,
  assigneeName: t.assignee?.name ?? null,
  dueDate: fromDate(t.dueDate),
  createdAt: t.createdAt.toISOString(),
});

const withAssignee = { assignee: { select: { name: true } } } as const;

type ProjectRow = {
  id: string;
  name: string;
  description: string;
  status: string;
  dueDate: Date | null;
  createdAt: Date;
};

const toSummary = (p: ProjectRow, taskCount: number, doneCount: number): ProjectSummary => ({
  id: p.id,
  name: p.name,
  description: p.description,
  status: p.status as ProjectStatus,
  dueDate: fromDate(p.dueDate),
  taskCount,
  doneCount,
  createdAt: p.createdAt.toISOString(),
});

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  private async counts(tx: Tx, projectIds: string[]) {
    const groups = await tx.task.groupBy({
      by: ['projectId', 'status'],
      where: { projectId: { in: projectIds } },
      _count: { _all: true },
    });
    const total = new Map<string, number>();
    const done = new Map<string, number>();
    for (const g of groups) {
      total.set(g.projectId, (total.get(g.projectId) ?? 0) + g._count._all);
      if (g.status === 'DONE') done.set(g.projectId, g._count._all);
    }
    return { total, done };
  }

  list(auth: AuthContext, status?: ProjectStatus): Promise<ProjectSummary[]> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const rows = await tx.project.findMany({
        where: status ? { status } : { status: { not: 'ARCHIVED' } },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 200,
      });
      const { total, done } = await this.counts(
        tx,
        rows.map((r) => r.id),
      );
      return rows.map((r) => toSummary(r, total.get(r.id) ?? 0, done.get(r.id) ?? 0));
    });
  }

  get(auth: AuthContext, id: string): Promise<ProjectDetail> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const row = await tx.project.findUnique({
        where: { id },
        include: { tasks: { orderBy: { createdAt: 'asc' }, include: withAssignee } },
      });
      if (!row) throw new NotFoundException('Project not found');
      const tasks = row.tasks.map(toTask);
      return {
        ...toSummary(row, tasks.length, tasks.filter((t) => t.status === 'DONE').length),
        tasks,
      };
    });
  }

  private audit(
    tx: Tx,
    auth: AuthContext,
    meta: RequestMeta,
    action: string,
    entityId: string,
    metadata: Prisma.InputJsonObject,
  ) {
    return tx.auditLog.create({
      data: {
        tenantId: auth.tenantId as string,
        actorUserId: auth.userId,
        action,
        entityType: 'project',
        entityId,
        ipAddress: meta.ip,
        metadata,
      },
    });
  }

  create(auth: AuthContext, input: ProjectInput, meta: RequestMeta): Promise<ProjectSummary> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const row = await tx.project.create({
        data: {
          tenantId: auth.tenantId as string,
          name: input.name,
          description: input.description,
          status: input.status,
          dueDate: toDate(input.dueDate),
        },
      });
      await this.audit(tx, auth, meta, 'project.created', row.id, { name: row.name });
      return toSummary(row, 0, 0);
    });
  }

  update(
    auth: AuthContext,
    id: string,
    input: Partial<ProjectInput>,
    meta: RequestMeta,
  ): Promise<ProjectSummary> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.project.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Project not found');
      const row = await tx.project.update({
        where: { id },
        data: { ...input, dueDate: toDate(input.dueDate) },
      });
      const changed = Object.keys(input).filter((k) => {
        const key = k as keyof ProjectInput;
        const prev = key === 'dueDate' ? fromDate(before.dueDate) : before[key];
        return input[key] !== prev;
      });
      if (changed.length > 0) {
        await this.audit(tx, auth, meta, 'project.updated', id, { name: row.name, changed });
      }
      const { total, done } = await this.counts(tx, [id]);
      return toSummary(row, total.get(id) ?? 0, done.get(id) ?? 0);
    });
  }

  remove(auth: AuthContext, id: string, meta: RequestMeta): Promise<void> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.project.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Project not found');
      await tx.project.delete({ where: { id } }); // its tasks go with it (cascade)
      await this.audit(tx, auth, meta, 'project.deleted', id, { name: before.name });
    });
  }

  /** The assignee must be an active member of this organization (RLS hides other tenants' rows). */
  private async assertAssignee(tx: Tx, assigneeId: string | null | undefined) {
    if (!assigneeId) return;
    const m = await tx.membership.findFirst({ where: { userId: assigneeId, status: 'ACTIVE' } });
    if (!m)
      throw new BadRequestException('The assignee must be an active member of this organization');
  }

  addTask(auth: AuthContext, projectId: string, input: TaskInput): Promise<ProjectTask> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const project = await tx.project.findUnique({
        where: { id: projectId },
        select: { id: true },
      });
      if (!project) throw new NotFoundException('Project not found');
      await this.assertAssignee(tx, input.assigneeId);
      const row = await tx.task.create({
        data: {
          tenantId: auth.tenantId as string,
          projectId,
          title: input.title,
          description: input.description,
          status: input.status,
          priority: input.priority,
          assigneeId: input.assigneeId,
          dueDate: toDate(input.dueDate),
        },
        include: withAssignee,
      });
      return toTask(row);
    });
  }

  updateTask(auth: AuthContext, taskId: string, input: Partial<TaskInput>): Promise<ProjectTask> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const existing = await tx.task.findUnique({ where: { id: taskId }, select: { id: true } });
      if (!existing) throw new NotFoundException('Task not found');
      await this.assertAssignee(tx, input.assigneeId);
      const row = await tx.task.update({
        where: { id: taskId },
        data: { ...input, dueDate: toDate(input.dueDate) },
        include: withAssignee,
      });
      return toTask(row);
    });
  }

  removeTask(auth: AuthContext, taskId: string): Promise<void> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const { count } = await tx.task.deleteMany({ where: { id: taskId } });
      if (count === 0) throw new NotFoundException('Task not found');
    });
  }
}
