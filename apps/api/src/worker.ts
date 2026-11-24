import { shutdownTelemetry } from './otel';
import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { INFRA_MODULES } from './app.module';
import { FinanceModule } from './modules/finance/finance.module';
import { EmailProcessor, MaintenanceProcessor, PaymentWebhookProcessor, RevalidateProcessor, Scheduler } from './worker/processors';

/**
 * Background worker process (BullMQ). Runs the same business modules as the API
 * but without HTTP. Scale horizontally: run N worker containers.
 */
@Module({
  imports: [...INFRA_MODULES, FinanceModule],
  providers: [EmailProcessor, PaymentWebhookProcessor, RevalidateProcessor, MaintenanceProcessor, Scheduler],
})
class WorkerModule {}

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks(); // drains in-flight jobs on SIGTERM
  process.on('SIGTERM', () => void shutdownTelemetry());
  app.get(Logger).log('Worker started');
}

void bootstrap();
