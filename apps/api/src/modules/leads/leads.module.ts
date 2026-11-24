import { Controller, Delete, Get, HttpCode, Injectable, Module, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Prisma } from '@tsr/db';
import { contactFormSchema, LEAD_STATUSES, PRIORITIES, type ContactFormInput } from '@tsr/shared';
import { env } from '../../config/env';
import { AuditService, diff } from '../../common/audit.service';
import { Actor, AuthedRequest, can, CurrentActor, Perms, Public } from '../../common/auth/actor';
import { randomToken, sha256 } from '../../common/crypto.util';
import { BadRequest, Conflict, Forbidden, NotFound } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { EmailService } from '../email/email.service';
import { templates } from '../email/templates';
import { TurnstileService } from '../integrations/turnstile.service';
import { NotificationsService } from '../notifications/notifications.service';
import { hashPassword } from '../auth/password';

const opt = (max: number) => z.string().trim().max(max).nullable().optional();

const leadSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().toLowerCase().email().max(191),
  phone: opt(32),
  company: opt(160),
  website: opt(255),
  country: opt(100),
  city: opt(100),
  serviceInterest: opt(160),
  budget: opt(60),
  message: opt(5000),
  sourceId: z.coerce.number().int().positive().nullable().optional(),
  priority: z.enum(PRIORITIES).optional(),
});
const leadUpdateSchema = leadSchema.partial().extend({
  status: z.enum(LEAD_STATUSES).optional(),
  assignedToId: z.string().uuid().nullable().optional(),
});
const activitySchema = z.object({ type: z.enum(['CALL', 'EMAIL', 'MEETING', 'NOTE']), description: z.string().trim().min(2).max(500) });
const noteSchema = z.object({ content: z.string().trim().min(1).max(5000) });
const convertSchema = z.object({
  companyName: z.string().trim().min(2).max(200),
  countryCode: z.string().length(2).default('IN'),
  currencyCode: z.string().length(3).default('INR'),
  accountManagerId: z.string().uuid().optional(),
  createPortalUser: z.boolean().default(true),
});
const listSchema = listQuery({
  status: z.enum(LEAD_STATUSES).optional(),
  assignedToId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly email: EmailService,
    private readonly notifications: NotificationsService,
    private readonly turnstile: TurnstileService,
  ) {}

  async submitContact(input: ContactFormInput, ip?: string, userAgent?: string) {
    // Honeypot: silently accept to avoid teaching bots
    if (input.companyWebsite2) return { ok: true };
    const captcha = await this.turnstile.verify(input.turnstileToken, ip);
    if (!captcha.ok) throw BadRequest('Spam protection check failed. Please retry.');

    const org = await this.prisma.organization.findFirstOrThrow({ orderBy: { id: 'asc' } });
    const sourceKey = input.formKey === 'location' ? 'location-page' : 'website';
    const source = await this.prisma.leadSource.findUnique({ where: { organizationId_key: { organizationId: org.id, key: sourceKey } } });

    // De-duplicate: same email within 24h appends to the existing open lead
    const recent = await this.prisma.lead.findFirst({
      where: { organizationId: org.id, email: input.email, deletedAt: null, createdAt: { gt: new Date(Date.now() - 24 * 3600 * 1000) }, status: { notIn: ['WON', 'LOST', 'SPAM'] } },
      orderBy: { createdAt: 'desc' },
    });
    const { turnstileToken: _t, companyWebsite2: _h, ...payload } = input;

    const lead = await this.prisma.$transaction(async (tx) => {
      const lead =
        recent ??
        (await tx.lead.create({
          data: {
            organizationId: org.id,
            sourceId: source?.id,
            fullName: input.fullName,
            email: input.email,
            phone: input.phone || null,
            company: input.company || null,
            website: input.website || null,
            serviceInterest: input.serviceInterest || null,
            budget: input.budget || null,
            message: input.message,
            landingPage: input.landingPage,
            utmSource: input.utmSource,
            utmMedium: input.utmMedium,
            utmCampaign: input.utmCampaign,
            ipAddress: ip?.slice(0, 45),
            activities: { create: { type: 'CREATED', description: `Enquiry received via ${input.formKey} form` } },
          },
        }));
      if (recent) {
        await tx.leadActivity.create({ data: { leadId: lead.id, type: 'NOTE', description: 'Follow-up message received via website form', metadata: { message: input.message.slice(0, 2000) } } });
      }
      await tx.contactSubmission.create({
        data: { organizationId: org.id, leadId: lead.id, formKey: input.formKey, payload: payload as never, ipAddress: ip?.slice(0, 45), userAgent: userAgent?.slice(0, 500), turnstileVerified: captcha.verified },
      });
      return lead;
    });

    const staff = await this.notifications.staffWith(org.id, ['lead.manage']);
    await this.notifications.notify({ userIds: staff, type: 'lead.created', title: `New enquiry: ${lead.fullName}`, body: input.serviceInterest || undefined, link: `/admin/leads/${lead.publicId}`, email: false });
    if (env.LEADS_NOTIFY_EMAIL) {
      await this.email.send(env.LEADS_NOTIFY_EMAIL, 'new-lead', templates.newLead(lead, `${env.APP_URL}/admin/leads/${lead.publicId}`), { type: 'lead', id: lead.publicId });
    }
    if (!recent) await this.email.send(lead.email, 'lead-ack', templates.leadAcknowledgement(lead.fullName), { type: 'lead', id: lead.publicId });
    return { ok: true };
  }

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const assignee = q.assignedToId ? await this.prisma.user.findUnique({ where: { publicId: q.assignedToId }, select: { id: true } }) : null;
    const where: Prisma.LeadWhereInput = {
      organizationId: actor.orgId,
      deletedAt: null,
      ...(q.status ? { status: q.status } : {}),
      ...(assignee ? { assignedToId: assignee.id } : {}),
      ...(q.from || q.to ? { createdAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
      ...(q.search ? { OR: [{ fullName: { contains: q.search } }, { email: { contains: q.search } }, { company: { contains: q.search } }, { phone: { contains: q.search } }] } : {}),
    };
    const sort = ['createdAt', 'updatedAt', 'fullName', 'status', 'priority'].includes(q.sort ?? '') ? q.sort! : 'createdAt';
    const [data, total] = await Promise.all([
      this.prisma.lead.findMany({
        where, orderBy: { [sort]: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, fullName: true, email: true, phone: true, company: true, serviceInterest: true, status: true, priority: true, createdAt: true,
          source: { select: { name: true } }, assignedTo: { select: { publicId: true, fullName: true } },
        },
      }),
      this.prisma.lead.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  private async find(actor: Actor, publicId: string) {
    const lead = await this.prisma.lead.findFirst({ where: { publicId, organizationId: actor.orgId, deletedAt: null } });
    if (!lead) throw NotFound('Lead');
    return lead;
  }

  async get(actor: Actor, publicId: string) {
    const lead = await this.prisma.lead.findFirst({
      where: { publicId, organizationId: actor.orgId, deletedAt: null },
      include: {
        source: true,
        assignedTo: { select: { publicId: true, fullName: true } },
        convertedClient: { select: { publicId: true, companyName: true } },
        activities: { orderBy: { createdAt: 'desc' }, take: 100 },
        notes: { orderBy: { createdAt: 'desc' }, include: { author: { select: { fullName: true } } } },
        submissions: { orderBy: { createdAt: 'desc' }, take: 20, select: { formKey: true, payload: true, createdAt: true, turnstileVerified: true } },
      },
    });
    if (!lead) throw NotFound('Lead');
    const { ipAddress: _ip, ...rest } = lead;
    return rest;
  }

  async create(actor: Actor, dto: z.infer<typeof leadSchema>) {
    const manual = await this.prisma.leadSource.findUnique({ where: { organizationId_key: { organizationId: actor.orgId, key: 'manual' } } });
    const lead = await this.prisma.lead.create({
      data: { ...dto, organizationId: actor.orgId, sourceId: dto.sourceId ?? manual?.id, activities: { create: { type: 'CREATED', description: `Created manually by ${actor.fullName}`, actorId: actor.userId } } },
    });
    await this.audit.log(actor, 'lead.create', 'lead', lead.publicId);
    return this.get(actor, lead.publicId);
  }

  async update(actor: Actor, publicId: string, dto: z.infer<typeof leadUpdateSchema>) {
    const lead = await this.find(actor, publicId);
    const { assignedToId, ...rest } = dto;
    const data: Prisma.LeadUncheckedUpdateInput = { ...rest };
    const activities: Prisma.LeadActivityCreateManyInput[] = [];
    if (assignedToId !== undefined) {
      if (assignedToId === null) data.assignedToId = null;
      else {
        const u = await this.prisma.user.findFirst({ where: { publicId: assignedToId, organizationId: actor.orgId, userType: 'STAFF', status: 'ACTIVE' } });
        if (!u) throw BadRequest('Assignee must be an active staff user');
        data.assignedToId = u.id;
        activities.push({ leadId: lead.id, type: 'ASSIGNED', description: `Assigned to ${u.fullName}`, actorId: actor.userId });
        if (u.id !== actor.userId) {
          await this.notifications.notify({ userIds: [u.id], type: 'lead.created', title: `Lead assigned to you: ${lead.fullName}`, link: `/admin/leads/${lead.publicId}` });
        }
      }
    }
    if (dto.status && dto.status !== lead.status) {
      activities.push({ leadId: lead.id, type: 'STATUS_CHANGED', description: `Status ${lead.status} → ${dto.status}`, actorId: actor.userId, metadata: { from: lead.status, to: dto.status } });
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const u = await tx.lead.update({ where: { id: lead.id }, data });
      if (activities.length) await tx.leadActivity.createMany({ data: activities });
      return u;
    });
    await this.audit.log(actor, 'lead.update', 'lead', publicId, diff(lead as never, updated as never));
    return this.get(actor, publicId);
  }

  async addNote(actor: Actor, publicId: string, content: string) {
    const lead = await this.find(actor, publicId);
    await this.prisma.leadNote.create({ data: { leadId: lead.id, authorId: actor.userId, content } });
    return this.get(actor, publicId);
  }

  async addActivity(actor: Actor, publicId: string, dto: z.infer<typeof activitySchema>) {
    const lead = await this.find(actor, publicId);
    await this.prisma.leadActivity.create({ data: { leadId: lead.id, type: dto.type, description: dto.description, actorId: actor.userId } });
    if (lead.status === 'NEW') await this.prisma.lead.update({ where: { id: lead.id }, data: { status: 'CONTACTED' } });
    return this.get(actor, publicId);
  }

  /** Enquiry → Client creation (step 2 of the delivery workflow). */
  async convert(actor: Actor, publicId: string, dto: z.infer<typeof convertSchema>) {
    if (!can(actor, 'lead.manage') || !can(actor, 'client.manage')) throw Forbidden('Converting leads requires lead and client management permissions');
    const lead = await this.find(actor, publicId);
    if (lead.convertedClientId) throw Conflict('Lead is already converted');
    const manager = dto.accountManagerId
      ? await this.prisma.user.findFirst({ where: { publicId: dto.accountManagerId, organizationId: actor.orgId, userType: 'STAFF' } })
      : null;
    const clientRole = await this.prisma.role.findUniqueOrThrow({ where: { key: 'CLIENT' } });
    const existingUser = await this.prisma.user.findUnique({ where: { email: lead.email } });
    if (dto.createPortalUser && existingUser && existingUser.userType !== 'CLIENT') {
      throw Conflict('This email already belongs to a non-client account. Uncheck "create portal user" or use a different contact email.');
    }
    let inviteToken: string | undefined;

    const client = await this.prisma.$transaction(async (tx) => {
      const client = await tx.client.create({
        data: {
          organizationId: actor.orgId,
          companyName: dto.companyName,
          email: lead.email,
          phone: lead.phone,
          website: lead.website,
          city: lead.city,
          countryCode: dto.countryCode,
          currencyCode: dto.currencyCode,
          accountManagerId: manager?.id ?? actor.userId,
          status: 'ACTIVE',
        },
      });
      let userId: number | null = existingUser?.userType === 'CLIENT' ? existingUser.id : null;
      if (dto.createPortalUser && !existingUser) {
        const user = await tx.user.create({
          data: {
            organizationId: actor.orgId,
            email: lead.email,
            fullName: lead.fullName,
            phone: lead.phone,
            passwordHash: await hashPassword(randomToken(24)),
            userType: 'CLIENT',
            status: 'ACTIVE',
            emailVerifiedAt: new Date(),
            roles: { create: { roleId: clientRole.id, assignedById: actor.userId } },
          },
        });
        userId = user.id;
        inviteToken = randomToken(32);
        await tx.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(inviteToken), expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000) } });
      }
      await tx.clientContact.create({ data: { clientId: client.id, userId, fullName: lead.fullName, email: lead.email, phone: lead.phone, isPrimary: true } });
      await tx.lead.update({ where: { id: lead.id }, data: { status: 'WON', convertedClientId: client.id, convertedAt: new Date() } });
      await tx.leadActivity.create({ data: { leadId: lead.id, type: 'CONVERTED', description: `Converted to client ${client.companyName}`, actorId: actor.userId } });
      return client;
    });

    if (inviteToken) {
      await this.email.send(
        lead.email,
        'client-invite',
        templates.notification('Your The SEO Rush client dashboard is ready', 'Set your password to access projects, reports, files and invoices. This link is valid for 7 days.', `${env.APP_URL}/reset-password?token=${inviteToken}`),
        { type: 'client', id: client.publicId },
      );
    }
    await this.audit.log(actor, 'lead.convert', 'lead', publicId, { clientId: client.publicId });
    return { clientId: client.publicId };
  }

  async remove(actor: Actor, publicId: string) {
    const lead = await this.find(actor, publicId);
    await this.prisma.lead.update({ where: { id: lead.id }, data: { deletedAt: new Date() } });
    await this.audit.log(actor, 'lead.delete', 'lead', publicId);
    return { ok: true };
  }
}

@ApiTags('Public website')
@Controller({ path: 'public', version: '1' })
export class ContactController {
  constructor(private readonly leads: LeadsService) {}

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('contact')
  @HttpCode(201)
  @ApiZodBody(contactFormSchema)
  contact(@ZBody(contactFormSchema) body: ContactFormInput, @Req() req: AuthedRequest) {
    return this.leads.submitContact(body, req.ip, req.headers['user-agent']);
  }
}

@ApiTags('Admin · CRM')
@Controller({ path: 'admin/leads', version: '1' })
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get() @Perms('lead.read')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.leads.list(a, q); }

  @Get(':id') @Perms('lead.read')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.leads.get(a, id); }

  @Post() @Perms('lead.manage') @ApiZodBody(leadSchema)
  create(@CurrentActor() a: Actor, @ZBody(leadSchema) dto: z.infer<typeof leadSchema>) { return this.leads.create(a, dto); }

  @Patch(':id') @Perms('lead.manage') @ApiZodBody(leadUpdateSchema)
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(leadUpdateSchema) dto: z.infer<typeof leadUpdateSchema>) { return this.leads.update(a, id, dto); }

  @Post(':id/notes') @Perms('lead.manage') @ApiZodBody(noteSchema)
  note(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(noteSchema) dto: { content: string }) { return this.leads.addNote(a, id, dto.content); }

  @Post(':id/activities') @Perms('lead.manage') @ApiZodBody(activitySchema)
  activity(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(activitySchema) dto: z.infer<typeof activitySchema>) { return this.leads.addActivity(a, id, dto); }

  @Post(':id/convert') @Perms('lead.manage', 'client.manage') @ApiZodBody(convertSchema)
  convert(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(convertSchema) dto: z.infer<typeof convertSchema>) { return this.leads.convert(a, id, dto); }

  @Delete(':id') @Perms('lead.manage')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.leads.remove(a, id); }
}

@Module({ controllers: [ContactController, LeadsController], providers: [LeadsService, TurnstileService] })
export class LeadsModule {}
