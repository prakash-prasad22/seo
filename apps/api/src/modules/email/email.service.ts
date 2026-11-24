import { Global, Injectable, Logger, Module } from '@nestjs/common';
import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../../config/env';
import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/redis.service';
import { QueueService } from '../queue/queue.module';
import type { RenderedEmail } from './templates';

export interface EmailProvider {
  readonly name: string;
  send(msg: { to: string; subject: string; html: string; text: string }): Promise<{ messageId?: string }>;
}

class SmtpProvider implements EmailProvider {
  readonly name = 'smtp';
  private transport: Transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 20_000,
  });
  async send(msg: { to: string; subject: string; html: string; text: string }) {
    const info = await this.transport.sendMail({ from: env.EMAIL_FROM, ...msg });
    return { messageId: info.messageId };
  }
}

class ResendProvider implements EmailProvider {
  readonly name = 'resend';
  async send(msg: { to: string; subject: string; html: string; text: string }) {
    if (!env.RESEND_API_KEY) throw new Error('RESEND_API_KEY not configured');
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Resend responded ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const body = (await res.json()) as { id?: string };
    return { messageId: body.id };
  }
}

const BODY_TTL = 7 * 24 * 3600;
const bodyKey = (id: number) => `email-body:${id}`;

/**
 * Emails are logged in `email_logs` and delivered asynchronously by the worker
 * (BullMQ retries with exponential backoff). Rendered bodies live in Redis only
 * (they may contain one-time tokens, so they are not persisted in MySQL).
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  readonly provider: EmailProvider = env.EMAIL_PROVIDER === 'resend' ? new ResendProvider() : new SmtpProvider();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly queue: QueueService,
  ) {}

  async send(to: string, template: string, email: RenderedEmail, related?: { type: string; id: string | number }) {
    const log = await this.prisma.emailLog.create({
      data: {
        toEmail: to,
        template,
        subject: email.subject.slice(0, 255),
        provider: this.provider.name,
        relatedEntityType: related?.type,
        relatedEntityId: related ? String(related.id) : undefined,
      },
    });
    try {
      await this.redis.client.set(bodyKey(log.id), JSON.stringify(email), 'EX', BODY_TTL);
      await this.queue.sendEmail(log.id);
    } catch (e) {
      this.logger.error(`failed to enqueue email ${log.id}: ${(e as Error).message}`);
      await this.prisma.emailLog.update({ where: { id: log.id }, data: { status: 'FAILED', error: 'Queue unavailable' } });
    }
    return log.id;
  }

  /** Executed by the worker. Throws to trigger a BullMQ retry. */
  async deliver(emailLogId: number) {
    const log = await this.prisma.emailLog.findUnique({ where: { id: emailLogId } });
    if (!log || log.status === 'SENT') return;
    const raw = await this.redis.client.get(bodyKey(emailLogId));
    if (!raw) {
      await this.prisma.emailLog.update({ where: { id: log.id }, data: { status: 'FAILED', error: 'Email body expired' } });
      return;
    }
    const content = JSON.parse(raw) as RenderedEmail;
    try {
      const res = await this.provider.send({ to: log.toEmail, subject: log.subject, html: content.html, text: content.text });
      await this.prisma.emailLog.update({
        where: { id: log.id },
        data: { status: 'SENT', sentAt: new Date(), error: null, providerMessageId: res.messageId?.slice(0, 191), attempts: { increment: 1 } },
      });
      await this.redis.client.del(bodyKey(emailLogId));
    } catch (e) {
      await this.prisma.emailLog.update({
        where: { id: log.id },
        data: { status: 'FAILED', error: (e as Error).message.slice(0, 2000), attempts: { increment: 1 } },
      });
      throw e;
    }
  }
}

@Global()
@Module({ providers: [EmailService], exports: [EmailService] })
export class EmailModule {}
