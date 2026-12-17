import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { z } from 'zod';
import type { Env } from '../config/env.js';
import { PrismaClient, type Prisma } from '../generated/prisma/client.js';

const uuid = z.string().uuid();

export interface TenantContext {
  tenantId: string;
  /** The signed-in user. Lets policies such as "list my own memberships" apply. */
  userId?: string;
}

export type Tx = Prisma.TransactionClient;

/**
 * The only door to the database.
 *
 * The API connects as the restricted `nexus_app` role, so PostgreSQL row-level security applies.
 * Every tenant-owned query MUST run through withTenant(): it opens a transaction and sets the
 * tenant for that transaction only, so nothing leaks to other requests on a pooled connection.
 * A query run outside withTenant() sees no tenant-owned rows at all (fail closed).
 */
@Injectable()
export class PrismaService implements OnModuleDestroy {
  /** Raw client. Use withTenant()/withUser() for application queries instead. */
  readonly client: PrismaClient;

  constructor(config: ConfigService<Env, true>) {
    const adapter = new PrismaPg({ connectionString: config.getOrThrow('DATABASE_URL') });
    this.client = new PrismaClient({ adapter });
  }

  withTenant<T>(ctx: TenantContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
    const tenantId = uuid.parse(ctx.tenantId);
    const userId = ctx.userId === undefined ? '' : uuid.parse(ctx.userId);
    return this.run(tenantId, userId, fn);
  }

  /** For flows that happen before a tenant is chosen, e.g. "list the tenants I belong to". */
  withUser<T>(userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.run('', uuid.parse(userId), fn);
  }

  private run<T>(tenantId: string, userId: string, fn: (tx: Tx) => Promise<T>): Promise<T> {
    return this.client.$transaction(async (tx) => {
      // is_local = true: the setting disappears when this transaction ends.
      await tx.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true), set_config('app.user_id', ${userId}, true)`;
      return fn(tx);
    });
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}
