import { Controller, Get } from '@nestjs/common';
import type { AuthContext } from '../auth/auth.types.js';
import { CurrentAuth } from '../auth/decorators.js';
import { DashboardService } from './dashboard.service.js';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  /** No @RequirePermissions: every member gets the page; the service hides what they cannot read. */
  @Get()
  get(@CurrentAuth() auth: AuthContext) {
    return this.dashboard.get(auth);
  }
}
