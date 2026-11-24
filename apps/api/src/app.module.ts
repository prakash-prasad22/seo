import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { env, isProd } from './config/env';
import { AuditModule } from './common/audit.service';
import { AuthGuard, CsrfGuard, PermissionsGuard } from './common/auth/guards';
import { CoreModule } from './common/core.module';
import { GlobalExceptionFilter } from './common/http-exception.filter';
import { loggerModule } from './common/logger';
import { PrismaModule } from './common/prisma.service';
import { RedisModule, RedisService } from './common/redis.service';
import { RedisThrottlerStorage } from './common/throttler-redis.storage';
import { AuthModule } from './modules/auth/auth.controller';
import { CmsModule } from './modules/cms/cms.module';
import { EmailModule } from './modules/email/email.service';
import { HealthModule } from './modules/health/health.controller';
import { LeadsModule } from './modules/leads/leads.module';
import { LocationsModule } from './modules/locations/locations.module';
import { NotificationsModule } from './modules/notifications/notifications.controller';
import { PublicModule } from './modules/public/public.controller';
import { QueueModule } from './modules/queue/queue.module';
import { FilesModule } from './modules/storage/files.controller';
import { DOMAIN_MODULES } from './modules/domain-modules';

/** Infrastructure shared by the HTTP app and the worker. */
export const INFRA_MODULES = [loggerModule, PrismaModule, RedisModule, CoreModule, AuditModule, QueueModule, EmailModule, NotificationsModule, FilesModule];

@Module({
  imports: [
    ...INFRA_MODULES,
    ThrottlerModule.forRootAsync({
      inject: [RedisService],
      useFactory: (redis: RedisService) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }],
        storage: new RedisThrottlerStorage(redis),
        // Test-only escape hatch for repeated automated runs; ignored in production
        skipIf: () => !isProd && env.DISABLE_RATE_LIMIT,
      }),
    }),
    HealthModule,
    AuthModule,
    PublicModule,
    CmsModule,
    LocationsModule,
    LeadsModule,
    ...DOMAIN_MODULES,
  ],
  providers: [
    { provide: APP_FILTER, useClass: GlobalExceptionFilter },
    // Order matters: rate limit → authenticate → CSRF → authorize
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
