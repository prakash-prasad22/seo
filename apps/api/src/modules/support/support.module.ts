import { Controller, Get, Injectable, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { messageSchema, PRIORITIES, TICKET_CATEGORIES, TICKET_STATUSES, ticketCreateSchema, type TicketCreateInput } from '@tsr/shared';
import { randomBytes } from 'crypto';
import { AuditService } from '../../common/audit.service';
import { Actor, can, CurrentActor, Perms } from '../../common/auth/actor';
import { projectScope, ticketScope } from '../../common/auth/scope';
import { BadRequest, Forbidden, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from '../notifications/notifications.service';

const updateSchema = z.object({ status: z.enum(TICKET_STATUSES).optional(), priority: z.enum(PRIORITIES).optional(), category: z.enum(TICKET_CATEGORIES).optional(), assignedToId: z.string().uuid().nullable().optional() });
const listSchema = listQuery({ status: z.enum(TICKET_STATUSES).optional(), priority: z.enum(PRIORITIES).optional(), mine: z.coerce.boolean().optional() });

@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  private portalLink(t: { publicId: string }, userType: string) {
    return userType === 'STAFF' ? `/admin/tickets/${t.publicId}` : userType === 'FREELANCER' ? `/freelancer/support/${t.publicId}` : `/client/support/${t.publicId}`;
  }

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const where: Prisma.SupportTicketWhereInput = {
      AND: [
        ticketScope(actor),
        q.status ? { status: q.status } : {},
        q.priority ? { priority: q.priority } : {},
        q.mine && can(actor, 'ticket.manage') ? { assignedToId: actor.userId } : {},
        q.search ? { OR: [{ subject: { contains: q.search } }, { ticketNumber: { contains: q.search } }] } : {},
      ],
    };
    const [data, total] = await Promise.all([
      this.prisma.supportTicket.findMany({
        where, orderBy: { updatedAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, ticketNumber: true, subject: true, category: true, priority: true, status: true, createdAt: true, updatedAt: true,
          requester: { select: { fullName: true, userType: true } }, assignedTo: { select: { publicId: true, fullName: true } }, client: { select: { companyName: true } },
        },
      }),
      this.prisma.supportTicket.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async get(actor: Actor, publicId: string) {
    const t = await this.prisma.supportTicket.findFirst({
      where: { publicId, ...ticketScope(actor) },
      include: {
        requester: { select: { publicId: true, fullName: true, email: true, userType: true } },
        assignedTo: { select: { publicId: true, fullName: true } },
        client: { select: { publicId: true, companyName: true } },
        project: { select: { publicId: true, name: true } },
        messages: {
          where: actor.userType === 'STAFF' ? {} : { isInternal: false },
          orderBy: { createdAt: 'asc' },
          include: { author: { select: { publicId: true, fullName: true, userType: true, avatarUrl: true } } },
        },
      },
    });
    if (!t) throw NotFound('Ticket');
    return t;
  }

  async create(actor: Actor, dto: TicketCreateInput) {
    const project = dto.projectId ? await this.prisma.project.findFirst({ where: { publicId: dto.projectId, ...projectScope(actor) } }) : null;
    if (dto.projectId && !project) throw BadRequest('Unknown project');
    const now = new Date();
    const ticketNumber = `TKT-${now.toISOString().slice(2, 10).replace(/-/g, '')}-${randomBytes(2).toString('hex').toUpperCase()}`;
    const t = await this.prisma.supportTicket.create({
      data: {
        organizationId: actor.orgId, ticketNumber, requesterId: actor.userId, clientId: project?.clientId ?? actor.clientIds[0] ?? null, projectId: project?.id,
        subject: dto.subject, category: dto.category, priority: dto.priority, assignedToId: project?.managerId ?? null,
        messages: { create: { authorId: actor.userId, body: dto.message } },
      },
    });
    await this.audit.log(actor, 'ticket.create', 'ticket', t.publicId);
    const staff = t.assignedToId ? [t.assignedToId] : await this.notifications.staffWith(actor.orgId, ['ticket.manage']);
    await this.notifications.notify({ userIds: staff, type: 'ticket.updated', title: `New ticket ${ticketNumber}: ${dto.subject}`, link: `/admin/tickets/${t.publicId}` });
    return this.get(actor, t.publicId);
  }

  async reply(actor: Actor, publicId: string, body: string, isInternal?: boolean) {
    const t = await this.prisma.supportTicket.findFirst({ where: { publicId, ...ticketScope(actor) } });
    if (!t) throw NotFound('Ticket');
    if (t.status === 'CLOSED') throw Unprocessable('This ticket is closed. Open a new ticket if you need more help.');
    const staff = actor.userType === 'STAFF' && can(actor, 'ticket.manage');
    if (isInternal && !staff) throw Forbidden('Only support staff can add internal notes');
    const nextStatus = isInternal ? t.status : staff ? 'WAITING_ON_CUSTOMER' : t.status === 'WAITING_ON_CUSTOMER' || t.status === 'RESOLVED' ? 'OPEN' : t.status;
    await this.prisma.$transaction([
      this.prisma.ticketMessage.create({ data: { ticketId: t.id, authorId: actor.userId, body, isInternal: !!isInternal } }),
      this.prisma.supportTicket.update({ where: { id: t.id }, data: { status: nextStatus, ...(staff && !t.assignedToId ? { assignedToId: actor.userId } : {}) } }),
    ]);
    if (!isInternal) {
      const requester = await this.prisma.user.findUniqueOrThrow({ where: { id: t.requesterId } });
      const recipients = staff ? [t.requesterId] : t.assignedToId ? [t.assignedToId] : await this.notifications.staffWith(actor.orgId, ['ticket.manage']);
      await this.notifications.notify({
        userIds: recipients.filter((id) => id !== actor.userId),
        type: 'ticket.updated',
        title: `Reply on ${t.ticketNumber}: ${t.subject}`,
        body: body.slice(0, 200),
        link: staff ? this.portalLink(t, requester.userType) : `/admin/tickets/${t.publicId}`,
      });
    }
    return this.get(actor, publicId);
  }

  async update(actor: Actor, publicId: string, dto: z.infer<typeof updateSchema>) {
    const t = await this.prisma.supportTicket.findFirst({ where: { publicId, organizationId: actor.orgId } });
    if (!t) throw NotFound('Ticket');
    const { assignedToId, ...rest } = dto;
    const data: Prisma.SupportTicketUncheckedUpdateInput = { ...rest };
    if (assignedToId !== undefined) {
      data.assignedToId = assignedToId ? (await this.prisma.user.findFirst({ where: { publicId: assignedToId, userType: 'STAFF', organizationId: actor.orgId } }))?.id ?? null : null;
    }
    if (dto.status === 'CLOSED' && t.status !== 'CLOSED') data.closedAt = new Date();
    await this.prisma.supportTicket.update({ where: { id: t.id }, data });
    await this.audit.log(actor, 'ticket.update', 'ticket', publicId, dto);
    if (dto.status && dto.status !== t.status) {
      const requester = await this.prisma.user.findUniqueOrThrow({ where: { id: t.requesterId } });
      await this.notifications.notify({ userIds: [t.requesterId], type: 'ticket.updated', title: `Ticket ${t.ticketNumber} is now ${dto.status.replace(/_/g, ' ').toLowerCase()}`, link: this.portalLink(t, requester.userType) });
    }
    return this.get(actor, publicId);
  }

  async close(actor: Actor, publicId: string) {
    const t = await this.prisma.supportTicket.findFirst({ where: { publicId, requesterId: actor.userId } });
    if (!t) throw NotFound('Ticket');
    await this.prisma.supportTicket.update({ where: { id: t.id }, data: { status: 'CLOSED', closedAt: new Date() } });
    await this.audit.log(actor, 'ticket.closed_by_requester', 'ticket', publicId);
    return this.get(actor, publicId);
  }
}

@ApiTags('Support')
@Controller({ path: 'tickets', version: '1' })
export class SupportController {
  constructor(private readonly svc: SupportService) {}

  @Get() @Perms('ticket.read', 'ticket.own')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('ticket.read', 'ticket.own')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Post() @Perms('ticket.own', 'ticket.manage') @ApiZodBody(ticketCreateSchema)
  create(@CurrentActor() a: Actor, @ZBody(ticketCreateSchema) d: TicketCreateInput) { return this.svc.create(a, d); }

  @Post(':id/messages') @Perms('ticket.own', 'ticket.manage') @ApiZodBody(messageSchema)
  reply(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(messageSchema) d: z.infer<typeof messageSchema>) { return this.svc.reply(a, id, d.body, d.isInternal); }

  @Patch(':id') @Perms('ticket.manage') @ApiZodBody(updateSchema)
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(updateSchema) d: z.infer<typeof updateSchema>) { return this.svc.update(a, id, d); }

  @Post(':id/close') @Perms('ticket.own')
  close(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.close(a, id); }
}

@Module({ controllers: [SupportController], providers: [SupportService] })
export class SupportModule {}
