import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import type { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.setGlobalPrefix('api');
  // Behind a proxy (Render, a load balancer) req.ip would be the proxy's; TRUST_PROXY = number of hops.
  const hops = config.get('TRUST_PROXY', { infer: true });
  if (hops > 0) app.set('trust proxy', hops);
  // Documents can be long; the default JSON limit (100 KB) is too small. Field limits are in zod.
  app.useBodyParser('json', { limit: '1mb' });
  app.use(cookieParser());
  app.use(helmet());
  app.enableCors({ origin: config.get('CORS_ORIGINS', { infer: true }), credentials: true });
  app.enableShutdownHooks();

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  console.log(`Nexus API listening on http://localhost:${port}/api`);
}

await bootstrap();
