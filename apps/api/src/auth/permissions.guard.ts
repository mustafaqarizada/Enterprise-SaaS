import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { PERMISSIONS_KEY } from './decorators.js';
import { hasPermission } from './permissions.js';

/**
 * Global guard, runs after AuthGuard. Permissions are read from the database on every request,
 * so removing someone from an organization or changing their role takes effect immediately.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!auth?.tenantId) throw new ForbiddenException('Select an organization first');

    const membership = await this.prisma.withTenant(
      { tenantId: auth.tenantId, userId: auth.userId },
      (tx) =>
        tx.membership.findUnique({
          where: { tenantId_userId: { tenantId: auth.tenantId as string, userId: auth.userId } },
          include: { role: true },
        }),
    );
    if (!membership || membership.status !== 'ACTIVE')
      throw new ForbiddenException('No access to this organization');
    if (!required.every((p) => hasPermission(membership.role.permissions, p))) {
      throw new ForbiddenException('You do not have permission to do that');
    }
    return true;
  }
}
