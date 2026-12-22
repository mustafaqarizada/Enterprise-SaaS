import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { CurrentAuth, RequirePermissions } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { PROJECT_STATUSES, TASK_PRIORITIES, TASK_STATUSES } from './projects.constants.js';
import { ProjectsService } from './projects.service.js';

const text = (max: number) => z.string().trim().max(max);
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'Not a real date')
  .nullable();

const projectFields = {
  name: text(120).min(2),
  description: text(2000),
  status: z.enum(PROJECT_STATUSES),
  dueDate: day,
};
const projectBody = z.object({
  ...projectFields,
  description: projectFields.description.default(''),
  status: projectFields.status.default('ACTIVE'),
  dueDate: projectFields.dueDate.default(null),
});
// PATCH only validates what was sent: no defaults may overwrite saved values.
const projectPatch = z
  .object(projectFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const taskFields = {
  title: text(200).min(1),
  description: text(4000),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  assigneeId: z.string().uuid().nullable(),
  dueDate: day,
};
const taskBody = z.object({
  ...taskFields,
  description: taskFields.description.default(''),
  status: taskFields.status.default('BACKLOG'),
  priority: taskFields.priority.default('NORMAL'),
  assigneeId: taskFields.assigneeId.default(null),
  dueDate: taskFields.dueDate.default(null),
});
const taskPatch = z
  .object(taskFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const listQuery = z.object({ status: z.enum(PROJECT_STATUSES).optional() });

const metaOf = (req: Request): RequestMeta => ({ ip: req.ip, userAgent: req.get('user-agent') });

@Controller()
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get('projects')
  @RequirePermissions('projects:read')
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(listQuery)) q: z.infer<typeof listQuery>,
  ) {
    return this.projects.list(auth, q.status);
  }

  @Get('projects/:id')
  @RequirePermissions('projects:read')
  get(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.projects.get(auth, id);
  }

  @Post('projects')
  @RequirePermissions('projects:write')
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(projectBody)) body: z.infer<typeof projectBody>,
    @Req() req: Request,
  ) {
    return this.projects.create(auth, body, metaOf(req));
  }

  @Patch('projects/:id')
  @RequirePermissions('projects:write')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(projectPatch)) body: z.infer<typeof projectPatch>,
    @Req() req: Request,
  ) {
    return this.projects.update(auth, id, body, metaOf(req));
  }

  @Delete('projects/:id')
  @HttpCode(204)
  @RequirePermissions('projects:write')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    await this.projects.remove(auth, id, metaOf(req));
  }

  @Post('projects/:id/tasks')
  @RequirePermissions('projects:write')
  addTask(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(taskBody)) body: z.infer<typeof taskBody>,
  ) {
    return this.projects.addTask(auth, id, body);
  }

  @Patch('tasks/:taskId')
  @RequirePermissions('projects:write')
  updateTask(
    @CurrentAuth() auth: AuthContext,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body(new ZodValidationPipe(taskPatch)) body: z.infer<typeof taskPatch>,
  ) {
    return this.projects.updateTask(auth, taskId, body);
  }

  @Delete('tasks/:taskId')
  @HttpCode(204)
  @RequirePermissions('projects:write')
  async removeTask(
    @CurrentAuth() auth: AuthContext,
    @Param('taskId', ParseUUIDPipe) taskId: string,
  ) {
    await this.projects.removeTask(auth, taskId);
  }
}
