import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import { env } from '../config/env';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../modules/email/email.service';
import { InvoicesService } from '../modules/finance/invoices';
import { PaymentsService } from '../modules/finance/payments';
import { WebhookProcessorService } from '../modules/finance/webhook-processor';
import { QUEUES } from '../modules/queue/queue.module';

@Processor(QUEUES.EMAIL, { concurrency: 5 })
export class EmailProcessor extends WorkerHost {
  constructor(private readonly email: EmailService) {
    super();
  }
  async process(job: Job<{ emailLogId: number }>) {
    await this.email.deliver(job.data.emailLogId);
  }
}

@Processor(QUEUES.WEBHOOKS, { concurrency: 3 })
export class PaymentWebhookProcessor extends WorkerHost {
  constructor(private readonly processor: WebhookProcessorService) {
    super();
  }
  async process(job: Job<{ webhookEventId: number }>) {
    await this.processor.process(job.data.webhookEventId);
  }
}

/** Calls the Next.js on-demand revalidation endpoint so CDN/ISR caches refresh after publishing. */
@Processor(QUEUES.REVALIDATE, { concurrency: 2 })
export class RevalidateProcessor extends WorkerHost {
  private readonly logger = new Logger(RevalidateProcessor.name);
  async process(job: Job<{ tags: string[]; paths: string[] }>) {
    const res = await fetch(`${env.WEB_INTERNAL_URL}/api/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': env.REVALIDATE_SECRET },
      body: JSON.stringify(job.data),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      this.logger.warn(`Revalidation failed: HTTP ${res.status}`);
      throw new Error(`revalidate ${res.status}`);
    }
  }
}

@Processor(QUEUES.MAINTENANCE, { concurrency: 1 })
export class MaintenanceProcessor extends WorkerHost {
  private readonly logger = new Logger(MaintenanceProcessor.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly invoices: InvoicesService,
    private readonly payments: PaymentsService,
  ) {
    super();
  }

  async process(job: Job) {
    switch (job.name) {
      case 'mark-overdue': {
        const n = await this.invoices.markOverdue();
        this.logger.log(`Marked ${n} invoices overdue`);
        return { overdue: n };
      }
      case 'reconcile-payments':
        return this.payments.reconcileOpenOrders();
      case 'cleanup': {
        const cutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000);
        const [s, e, p, l] = await Promise.all([
          this.prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lt: cutoff } }, { revokedAt: { lt: cutoff } }] } }),
          this.prisma.emailVerificationToken.deleteMany({ where: { expiresAt: { lt: cutoff } } }),
          this.prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: cutoff } } }),
          this.prisma.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 90 * 24 * 3600 * 1000) } } }),
        ]);
        return { sessions: s.count, emailTokens: e.count, resetTokens: p.count, loginAttempts: l.count };
      }
      default:
        this.logger.warn(`Unknown maintenance job ${job.name}`);
    }
  }
}

/** Registers repeatable jobs once (idempotent across worker instances via stable job ids). */
@Injectable()
export class Scheduler implements OnApplicationBootstrap {
  constructor(@InjectQueue(QUEUES.MAINTENANCE) private readonly queue: Queue) {}
  async onApplicationBootstrap() {
    await this.queue.upsertJobScheduler('mark-overdue', { pattern: '15 0 * * *', tz: 'UTC' }, { name: 'mark-overdue' });
    await this.queue.upsertJobScheduler('reconcile-payments', { every: 15 * 60 * 1000 }, { name: 'reconcile-payments' });
    await this.queue.upsertJobScheduler('cleanup', { pattern: '30 2 * * *', tz: 'UTC' }, { name: 'cleanup' });
  }
}
