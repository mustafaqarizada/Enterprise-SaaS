import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/decorators.js';
import type { HealthResponse } from '@nexus/shared';

@Controller('health')
export class HealthController {
  @Public()
  @Get()
  check(): HealthResponse {
    return {
      status: 'ok',
      service: 'nexus-api',
      version: process.env.npm_package_version ?? '0.1.0',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
