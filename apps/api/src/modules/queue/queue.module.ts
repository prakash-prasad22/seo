import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Global, Injectable, Logger, Module } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { env } from '../../config/env';

export const QUEUES = {
  EMAIL: 'email',
  WEBHOOKS: 'payment-webhooks',
  REVALIDATE: 'revalidate',
  MAINTENANCE: 'maintenance',
} as const;

export function redisConnection() {
  const u = new URL(env.REDIS_URL);
  return {
    host: u.hostname,
    port: Number(u.port || 6379),
    username: u.username || undefined,
    password: u.password ? decodeURIComponent(u.password) : undefined,
    db: u.pathname && u.pathname !== '/' ? Number(u.pathname.slice(1)) : 0,
    tls: u.protocol === 'rediss:' ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

const defaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 5000 },
  removeOnComplete: { age: 24 * 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

/** Producer facade so business modules never depend on BullMQ directly. */
@Injectable()
export class QueueService {
  private readonly logger = new Logger(QueueService.name);
  constructor(
    @InjectQueue(QUEUES.EMAIL) private readonly email: Queue,
    @InjectQueue(QUEUES.WEBHOOKS) private readonly webhooks: Queue,
    @InjectQueue(QUEUES.REVALIDATE) private readonly revalidate: Queue,
  ) {}

  async sendEmail(emailLogId: number) {
    await this.email.add('send', { emailLogId }, { jobId: `email-${emailLogId}` });
  }

  async processWebhook(webhookEventId: number) {
    await this.webhooks.add('process', { webhookEventId }, { jobId: `webhook-${webhookEventId}` });
  }

  /** Ask Next.js to revalidate cached public pages (on-demand ISR). */
  async revalidateWeb(tags: string[], paths: string[] = []) {
    try {
      await this.revalidate.add('revalidate', { tags, paths }, { attempts: 3, removeOnComplete: true });
    } catch (e) {
      this.logger.warn(`could not enqueue revalidation: ${(e as Error).message}`);
    }
  }
}

@Global()
@Module({
  imports: [
    BullModule.forRoot({ connection: redisConnection(), defaultJobOptions }),
    BullModule.registerQueue(
      { name: QUEUES.EMAIL },
      { name: QUEUES.WEBHOOKS },
      { name: QUEUES.REVALIDATE },
      { name: QUEUES.MAINTENANCE },
    ),
  ],
  providers: [QueueService],
  exports: [QueueService, BullModule],
})
export class QueueModule {}
