import { Controller, Delete, Get, Injectable, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { BILLING_PERIODS, CLIENT_SERVICE_STATUSES, CLIENT_STATUSES, emailSchema } from '@tsr/shared';
import { env } from '../../config/env';
import { AuditService, diff } from '../../common/audit.service';
import { Actor, CurrentActor, Perms } from '../../common/auth/actor';
import { invoiceScope, projectScope } from '../../common/auth/scope';
import { SessionService } from '../../common/auth/session.service';
import { randomToken, sha256 } from '../../common/crypto.util';
import { BadRequest, Conflict, Forbidden, NotFound } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { hashPassword } from '../auth/password';
import { EmailService } from '../email/email.service';
import { templates } from '../email/templates';

const opt = (max: number) => z.string().trim().max(max).nullable().optional();
const clientSchema = z.object({
  companyName: z.string().trim().min(2).max(200),
  legalName: opt(200),
  gstin: z.string().trim().toUpperCase().regex(/^[0-9A-Z]{15}$/).nullable().optional().or(z.literal('').transform(() => null)),
  website: opt(255),
  industryId: z.coerce.number().int().positive().nullable().optional(),
  email: emailSchema,
  phone: opt(32),
  addressLine1: opt(255),
  addressLine2: opt(255),
  city: opt(100),
  state: opt(100),
  stateCode: opt(4),
  countryCode: z.string().length(2).default('IN'),
  postalCode: opt(16),
  currencyCode: z.string().length(3).default('INR'),
  accountManagerId: z.string().uuid().nullable().optional(),
  status: z.enum(CLIENT_STATUSES).optional(),
  notes: opt(10000),
});
const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: emailSchema,
  phone: opt(32),
  designation: opt(120),
  isPrimary: z.boolean().optional(),
  canViewBilling: z.boolean().optional(),
  createPortalUser: z.boolean().default(false),
});
const clientServiceSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  pricingPlanId: z.coerce.number().int().positive().nullable().optional(),
  agreedPrice: z.coerce.number().min(0).max(1e12),
  currencyCode: z.string().length(3),
  billingPeriod: z.enum(BILLING_PERIODS).default('MONTHLY'),
  startDate: z.coerce.date().nullable().optional(),
  endDate: z.coerce.date().nullable().optional(),
  notes: opt(5000),
});
const clientServiceUpdate = clientServiceSchema.partial().extend({ status: z.enum(CLIENT_SERVICE_STATUSES).optional() });
const companySelfSchema = clientSchema.pick({ legalName: true, gstin: true, website: true, phone: true, addressLine1: true, addressLine2: true, city: true, state: true, stateCode: true, postalCode: true }).partial();
const listSchema = listQuery({ status: z.enum(CLIENT_STATUSES).optional() });

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly email: EmailService,
    private readonly sessions: SessionService,
  ) {}

  private async managerId(actor: Actor, publicId?: string | null) {
    if (publicId === undefined) return undefined;
    if (publicId === null) return null;
    const u = await this.prisma.user.findFirst({ where: { publicId, organizationId: actor.orgId, userType: 'STAFF' } });
    if (!u) throw BadRequest('Account manager must be a staff user');
    return u.id;
  }

  async find(actor: Actor, publicId: string) {
    const c = await this.prisma.client.findFirst({ where: { publicId, organizationId: actor.orgId, deletedAt: null } });
    if (!c) throw NotFound('Client');
    return c;
  }

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const where: Prisma.ClientWhereInput = {
      organizationId: actor.orgId,
      deletedAt: null,
      ...(q.status ? { status: q.status } : {}),
      ...(q.search ? { OR: [{ companyName: { contains: q.search } }, { email: { contains: q.search } }, { city: { contains: q.search } }] } : {}),
    };
    const sort = ['createdAt', 'companyName', 'status'].includes(q.sort ?? '') ? q.sort! : 'createdAt';
    const [data, total] = await Promise.all([
      this.prisma.client.findMany({
        where, orderBy: { [sort]: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, companyName: true, email: true, phone: true, city: true, countryCode: true, status: true, currencyCode: true, createdAt: true,
          accountManager: { select: { publicId: true, fullName: true } },
          _count: { select: { projects: true, invoices: true } },
        },
      }),
      this.prisma.client.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async get(actor: Actor, publicId: string) {
    const c = await this.prisma.client.findFirst({
      where: { publicId, organizationId: actor.orgId, deletedAt: null },
      include: {
        industry: true,
        accountManager: { select: { publicId: true, fullName: true, email: true } },
        contacts: { include: { user: { select: { publicId: true, status: true, lastLoginAt: true } } } },
        services: { include: { service: { select: { name: true } }, pricingPlan: { select: { name: true } } }, orderBy: { createdAt: 'desc' } },
        projects: { where: { deletedAt: null }, select: { publicId: true, name: true, code: true, status: true, progress: true, dueDate: true }, orderBy: { createdAt: 'desc' } },
        invoices: { select: { publicId: true, invoiceNumber: true, status: true, total: true, balanceDue: true, currencyCode: true, dueDate: true }, orderBy: { createdAt: 'desc' }, take: 20 },
        convertedFrom: { select: { publicId: true, fullName: true } },
      },
    });
    if (!c) throw NotFound('Client');
    return c;
  }

  async create(actor: Actor, dto: z.infer<typeof clientSchema>) {
    const { accountManagerId, ...rest } = dto;
    const client = await this.prisma.client.create({
      data: { ...rest, organizationId: actor.orgId, status: dto.status ?? 'ACTIVE', accountManagerId: (await this.managerId(actor, accountManagerId)) ?? actor.userId },
    });
    await this.audit.log(actor, 'client.create', 'client', client.publicId);
    return this.get(actor, client.publicId);
  }

  async update(actor: Actor, publicId: string, dto: Partial<z.infer<typeof clientSchema>>) {
    const c = await this.find(actor, publicId);
    const { accountManagerId, ...rest } = dto;
    const updated = await this.prisma.client.update({ where: { id: c.id }, data: { ...rest, accountManagerId: await this.managerId(actor, accountManagerId) } });
    await this.audit.log(actor, 'client.update', 'client', publicId, diff(c as never, updated as never));
    return this.get(actor, publicId);
  }

  async remove(actor: Actor, publicId: string) {
    const c = await this.find(actor, publicId);
    const openInvoices = await this.prisma.invoice.count({ where: { clientId: c.id, status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] } } });
    if (openInvoices) throw Conflict('Client has open invoices. Settle or void them first.');
    await this.prisma.client.update({ where: { id: c.id }, data: { deletedAt: new Date(), status: 'INACTIVE' } });
    await this.audit.log(actor, 'client.delete', 'client', publicId);
    return { ok: true };
  }

  async addContact(actor: Actor, publicId: string, dto: z.infer<typeof contactSchema>) {
    const c = await this.find(actor, publicId);
    let userId: number | null = null;
    let invite: string | undefined;
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      if (existing.userType !== 'CLIENT') throw Conflict('This email belongs to a staff or freelancer account');
      userId = existing.id;
    } else if (dto.createPortalUser) {
      const role = await this.prisma.role.findUniqueOrThrow({ where: { key: 'CLIENT' } });
      const user = await this.prisma.user.create({
        data: {
          organizationId: actor.orgId, email: dto.email, fullName: dto.fullName, phone: dto.phone ?? null, userType: 'CLIENT', status: 'ACTIVE',
          emailVerifiedAt: new Date(), passwordHash: await hashPassword(randomToken(24)), roles: { create: { roleId: role.id, assignedById: actor.userId } },
        },
      });
      userId = user.id;
      invite = randomToken(32);
      await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(invite), expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000) } });
    }
    const { createPortalUser: _c, ...data } = dto;
    if (data.isPrimary) await this.prisma.clientContact.updateMany({ where: { clientId: c.id }, data: { isPrimary: false } });
    await this.prisma.clientContact.create({ data: { ...data, clientId: c.id, userId } });
    if (invite) {
      await this.email.send(dto.email, 'client-invite', templates.notification(`You have been invited to ${c.companyName}'s client dashboard`, 'Set your password to access your projects, reports and invoices.', `${env.APP_URL}/reset-password?token=${invite}`));
    }
    // The user's cached actor holds clientIds — refresh it so access applies immediately
    if (userId) await this.sessions.invalidateUserCache(userId);
    await this.audit.log(actor, 'client.contact_added', 'client', publicId, { email: dto.email, portal: !!userId });
    return this.get(actor, publicId);
  }

  async removeContact(actor: Actor, publicId: string, contactId: number) {
    const c = await this.find(actor, publicId);
    const res = await this.prisma.clientContact.deleteMany({ where: { id: contactId, clientId: c.id } });
    if (!res.count) throw NotFound('Contact');
    await this.audit.log(actor, 'client.contact_removed', 'client', publicId, { contactId });
    return this.get(actor, publicId);
  }

  async addService(actor: Actor, publicId: string, dto: z.infer<typeof clientServiceSchema>) {
    const c = await this.find(actor, publicId);
    const svc = await this.prisma.service.findFirst({ where: { id: dto.serviceId, organizationId: actor.orgId } });
    if (!svc) throw BadRequest('Unknown service');
    const cs = await this.prisma.clientService.create({ data: { ...dto, clientId: c.id, status: 'PENDING_CONFIRMATION' } });
    await this.audit.log(actor, 'client.service_added', 'client_service', cs.publicId, { service: svc.name });
    return this.get(actor, publicId);
  }

  /** Service confirmation step: PENDING_CONFIRMATION → ACTIVE etc. */
  async updateService(actor: Actor, id: string, dto: z.infer<typeof clientServiceUpdate>) {
    const cs = await this.prisma.clientService.findFirst({ where: { publicId: id, client: { organizationId: actor.orgId } }, include: { client: true } });
    if (!cs) throw NotFound('Client service');
    const confirming = dto.status === 'ACTIVE' && cs.status === 'PENDING_CONFIRMATION';
    await this.prisma.clientService.update({
      where: { id: cs.id },
      data: { ...dto, ...(confirming ? { confirmedAt: new Date(), confirmedById: actor.userId } : {}) },
    });
    if (confirming && cs.client.status === 'PROSPECT') await this.prisma.client.update({ where: { id: cs.clientId }, data: { status: 'ACTIVE' } });
    await this.audit.log(actor, 'client.service_updated', 'client_service', id, dto);
    return this.get(actor, cs.client.publicId);
  }

  // ---- Client portal ----------------------------------------------------------

  private portalClientIds(actor: Actor) {
    if (actor.userType !== 'CLIENT' || !actor.clientIds.length) throw Forbidden('No client account is linked to this user');
    return actor.clientIds;
  }

  async overview(actor: Actor) {
    const clientIds = this.portalClientIds(actor);
    const [clients, projects, invoices, tickets, reports, unread] = await Promise.all([
      this.prisma.client.findMany({
        where: { id: { in: clientIds }, deletedAt: null },
        select: {
          publicId: true, companyName: true, status: true, currencyCode: true,
          accountManager: { select: { fullName: true, email: true, phone: true, avatarUrl: true } },
          services: { where: { status: { in: ['ACTIVE', 'PENDING_CONFIRMATION', 'PAUSED'] } }, select: { publicId: true, status: true, billingPeriod: true, agreedPrice: true, currencyCode: true, startDate: true, service: { select: { name: true, slug: true } } } },
        },
      }),
      this.prisma.project.findMany({ where: projectScope(actor), orderBy: { updatedAt: 'desc' }, take: 10, select: { publicId: true, name: true, code: true, status: true, progress: true, dueDate: true, manager: { select: { fullName: true } } } }),
      this.prisma.invoice.findMany({ where: invoiceScope(actor), orderBy: { issueDate: 'desc' }, take: 5, select: { publicId: true, invoiceNumber: true, status: true, total: true, balanceDue: true, currencyCode: true, dueDate: true } }),
      this.prisma.supportTicket.count({ where: { requesterId: actor.userId, status: { notIn: ['RESOLVED', 'CLOSED'] } } }),
      this.prisma.report.findMany({ where: { clientId: { in: clientIds }, status: 'PUBLISHED' }, orderBy: { publishedAt: 'desc' }, take: 5, select: { publicId: true, title: true, type: true, publishedAt: true } }),
      this.prisma.notification.count({ where: { userId: actor.userId, readAt: null } }),
    ]);
    const outstanding = await this.prisma.invoice.groupBy({ by: ['currencyCode'], where: { ...invoiceScope(actor), status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] } }, _sum: { balanceDue: true } });
    return { clients, projects, invoices, openTickets: tickets, reports, unreadNotifications: unread, outstanding: outstanding.map((o) => ({ currency: o.currencyCode, amount: o._sum.balanceDue })) };
  }

  async company(actor: Actor) {
    const ids = this.portalClientIds(actor);
    return this.prisma.client.findFirst({
      where: { id: ids[0], deletedAt: null },
      select: {
        publicId: true, companyName: true, legalName: true, gstin: true, website: true, email: true, phone: true, addressLine1: true, addressLine2: true,
        city: true, state: true, stateCode: true, countryCode: true, postalCode: true, currencyCode: true, contacts: { select: { fullName: true, email: true, designation: true, isPrimary: true } },
      },
    });
  }

  async updateCompany(actor: Actor, dto: z.infer<typeof companySelfSchema>) {
    const ids = this.portalClientIds(actor);
    const contact = await this.prisma.clientContact.findFirst({ where: { clientId: ids[0], userId: actor.userId } });
    if (!contact?.isPrimary) throw Forbidden('Only the primary contact can update company details');
    await this.prisma.client.update({ where: { id: ids[0] }, data: dto });
    await this.audit.log(actor, 'client.self_update', 'client', ids[0], dto);
    return this.company(actor);
  }
}

@ApiTags('Admin · Clients')
@Controller({ path: 'admin/clients', version: '1' })
export class ClientsController {
  constructor(private readonly svc: ClientsService) {}

  @Get() @Perms('client.read')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('client.read')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Post() @Perms('client.manage') @ApiZodBody(clientSchema)
  create(@CurrentActor() a: Actor, @ZBody(clientSchema) dto: z.infer<typeof clientSchema>) { return this.svc.create(a, dto); }

  @Patch(':id') @Perms('client.manage') @ApiZodBody(clientSchema.partial())
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(clientSchema.partial()) dto: Partial<z.infer<typeof clientSchema>>) { return this.svc.update(a, id, dto); }

  @Delete(':id') @Perms('client.manage')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.remove(a, id); }

  @Post(':id/contacts') @Perms('client.manage') @ApiZodBody(contactSchema)
  addContact(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(contactSchema) dto: z.infer<typeof contactSchema>) { return this.svc.addContact(a, id, dto); }

  @Delete(':id/contacts/:contactId') @Perms('client.manage')
  removeContact(@CurrentActor() a: Actor, @Param('id') id: string, @Param('contactId') contactId: string) { return this.svc.removeContact(a, id, Number(contactId)); }

  @Post(':id/services') @Perms('client.manage') @ApiZodBody(clientServiceSchema)
  addService(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(clientServiceSchema) dto: z.infer<typeof clientServiceSchema>) { return this.svc.addService(a, id, dto); }
}

@ApiTags('Admin · Clients')
@Controller({ path: 'admin/client-services', version: '1' })
export class ClientServicesController {
  constructor(private readonly svc: ClientsService) {}

  @Patch(':id') @Perms('client.manage') @ApiZodBody(clientServiceUpdate)
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(clientServiceUpdate) dto: z.infer<typeof clientServiceUpdate>) { return this.svc.updateService(a, id, dto); }
}

@ApiTags('Client portal')
@Controller({ path: 'portal/client', version: '1' })
export class ClientPortalController {
  constructor(private readonly svc: ClientsService) {}

  @Get('overview') @Perms('client.portal')
  overview(@CurrentActor() a: Actor) { return this.svc.overview(a); }

  @Get('company') @Perms('client.portal')
  company(@CurrentActor() a: Actor) { return this.svc.company(a); }

  @Patch('company') @Perms('client.portal') @ApiZodBody(companySelfSchema)
  updateCompany(@CurrentActor() a: Actor, @ZBody(companySelfSchema) dto: z.infer<typeof companySelfSchema>) { return this.svc.updateCompany(a, dto); }
}

@Module({ controllers: [ClientsController, ClientServicesController, ClientPortalController], providers: [ClientsService] })
export class ClientsModule {}
