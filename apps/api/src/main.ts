import { shutdownTelemetry } from './otel';
import 'reflect-metadata';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { correlationMiddleware } from './common/request-context';
import { allowedOrigins, env, isProd } from './config/env';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true, bufferLogs: true });
  app.useLogger(app.get(Logger));

  // Behind Nginx / load balancer: trust first proxy for req.ip and secure cookies
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(correlationMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          // Swagger UI needs these in non-production
          ...(isProd ? {} : { scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'], connectSrc: ["'self'"] }),
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
      hsts: isProd ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
    }),
  );
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '1mb' });

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: allowedOrigins, credentials: true, allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Request-Id'], maxAge: 600 });

  if (!isProd || process.env.SWAGGER_ENABLED === 'true') {
    const config = new DocumentBuilder()
      .setTitle('The SEO Rush API')
      .setDescription('REST API for the public website, admin dashboard, client portal and freelancer portal. Auth: HTTP-only session cookie `tsr_session` + `X-CSRF-Token` header for mutating requests.')
      .setVersion('1.0')
      .addCookieAuth('tsr_session')
      .build();
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config), { jsonDocumentUrl: 'api/docs-json' });
  }

  app.enableShutdownHooks();
  process.on('SIGTERM', () => void shutdownTelemetry());

  await app.listen(env.API_PORT, '0.0.0.0');
  app.get(Logger).log(`API listening on :${env.API_PORT} (docs: /api/docs)`);
}

void bootstrap();
