import { Controller, Get } from '@nestjs/common';
import { CurrentAuth, RequirePermissions } from '../auth/decorators.js';
import type { AuthContext } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Controller('roles')
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequirePermissions('roles:read')
  list(@CurrentAuth() auth: AuthContext) {
    return this.prisma.withTenant(
      { tenantId: auth.tenantId as string, userId: auth.userId },
      (tx) =>
        tx.role.findMany({
          orderBy: { name: 'asc' },
          select: { id: true, name: true, description: true, permissions: true, isSystem: true },
        }),
    );
  }
}
