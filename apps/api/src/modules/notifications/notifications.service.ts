import { Injectable, Logger } from '@nestjs/common';
import { env } from '../../config/env';
import { PrismaService } from '../../common/prisma.service';
import { EmailService } from '../email/email.service';
import { templates } from '../email/templates';

export interface NotifyInput {
  userIds: number[];
  type: string;
  title: string;
  body?: string;
  /** App-relative link, e.g. /client/invoices/<id> */
  link?: string;
  data?: Record<string, unknown>;
  email?: boolean;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  /** Creates in-app notifications and queues emails, honouring user preferences. Never throws. */
  async notify(input: NotifyInput) {
    const ids = [...new Set(input.userIds.filter(Boolean))];
    if (!ids.length) return;
    try {
      const prefs = await this.prisma.notificationPreference.findMany({ where: { userId: { in: ids }, eventType: input.type } });
      const disabled = (userId: number, channel: 'EMAIL' | 'IN_APP') =>
        prefs.some((p) => p.userId === userId && p.channel === channel && !p.enabled);

      const inApp = ids.filter((id) => !disabled(id, 'IN_APP'));
      if (inApp.length) {
        await this.prisma.notification.createMany({
          data: inApp.map((userId) => ({
            userId,
            type: input.type,
            title: input.title.slice(0, 200),
            body: input.body?.slice(0, 1000),
            link: input.link,
            data: input.data as never,
          })),
        });
      }
      if (input.email !== false) {
        const users = await this.prisma.user.findMany({
          where: { id: { in: ids.filter((id) => !disabled(id, 'EMAIL')) }, status: 'ACTIVE', deletedAt: null },
          select: { id: true, email: true },
        });
        for (const u of users) {
          await this.email.send(u.email, `notification:${input.type}`, templates.notification(input.title, input.body, input.link ? `${env.APP_URL}${input.link}` : undefined), {
            type: 'notification',
            id: input.type,
          });
        }
      }
    } catch (e) {
      this.logger.error(`notify failed (${input.type}): ${(e as Error).message}`);
    }
  }

  /** Staff users holding any of the given permissions (for routing alerts). */
  async staffWith(orgId: number, permissionKeys: string[]) {
    const users = await this.prisma.user.findMany({
      where: {
        organizationId: orgId,
        userType: 'STAFF',
        status: 'ACTIVE',
        deletedAt: null,
        roles: { some: { role: { permissions: { some: { permission: { key: { in: permissionKeys } } } } } } },
      },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }
}
