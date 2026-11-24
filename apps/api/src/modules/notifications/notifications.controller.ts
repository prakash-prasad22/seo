import { Body, Controller, Get, Global, Module, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Actor, CurrentActor } from '../../common/auth/actor';
import { NotFound } from '../../common/errors';
import { paginated, paginationSchema, PaginationQuery } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiPagination, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from './notifications.service';

export const NOTIFICATION_EVENTS = [
  'lead.created', 'project.updated', 'task.assigned', 'report.published', 'invoice.issued', 'payment.received',
  'ticket.updated', 'application.updated', 'assignment.created', 'submission.reviewed', 'payout.paid', 'freelancer.approved',
] as const;

const prefsSchema = z.object({
  preferences: z.array(z.object({ eventType: z.enum(NOTIFICATION_EVENTS), channel: z.enum(['EMAIL', 'IN_APP']), enabled: z.boolean() })).max(50),
});

/** Every authenticated user can manage their own notifications only. */
@ApiTags('Notifications')
@Controller({ path: 'notifications', version: '1' })
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiPagination()
  async list(@CurrentActor() actor: Actor, @ZQuery(paginationSchema.extend({ unread: z.coerce.boolean().optional() })) q: PaginationQuery & { unread?: boolean }) {
    const where = { userId: actor.userId, ...(q.unread ? { readAt: null } : {}) };
    const [data, total, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: { publicId: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId: actor.userId, readAt: null } }),
    ]);
    return { ...paginated(data, total, q), unread };
  }

  @Get('unread-count')
  async unread(@CurrentActor() actor: Actor) {
    return { count: await this.prisma.notification.count({ where: { userId: actor.userId, readAt: null } }) };
  }

  @Post(':id/read')
  async markRead(@CurrentActor() actor: Actor, @Param('id') id: string) {
    const res = await this.prisma.notification.updateMany({ where: { publicId: id, userId: actor.userId }, data: { readAt: new Date() } });
    if (!res.count) throw NotFound('Notification');
    return { ok: true };
  }

  @Post('read-all')
  async markAll(@CurrentActor() actor: Actor) {
    const res = await this.prisma.notification.updateMany({ where: { userId: actor.userId, readAt: null }, data: { readAt: new Date() } });
    return { updated: res.count };
  }

  @Get('preferences')
  async prefs(@CurrentActor() actor: Actor) {
    const saved = await this.prisma.notificationPreference.findMany({ where: { userId: actor.userId } });
    return NOTIFICATION_EVENTS.flatMap((eventType) =>
      (['EMAIL', 'IN_APP'] as const).map((channel) => ({
        eventType,
        channel,
        enabled: saved.find((s) => s.eventType === eventType && s.channel === channel)?.enabled ?? true,
      })),
    );
  }

  @Put('preferences')
  async savePrefs(@CurrentActor() actor: Actor, @ZBody(prefsSchema) body: z.infer<typeof prefsSchema>) {
    await this.prisma.$transaction(
      body.preferences.map((p) =>
        this.prisma.notificationPreference.upsert({
          where: { userId_channel_eventType: { userId: actor.userId, channel: p.channel, eventType: p.eventType } },
          update: { enabled: p.enabled },
          create: { userId: actor.userId, ...p },
        }),
      ),
    );
    return { ok: true };
  }
}

@Global()
@Module({ controllers: [NotificationsController], providers: [NotificationsService], exports: [NotificationsService] })
export class NotificationsModule {}
