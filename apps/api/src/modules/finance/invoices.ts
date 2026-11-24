import { Controller, Delete, Get, Injectable, Param, Patch, Post, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { INVOICE_STATUSES } from '@tsr/shared';
import type { Response } from 'express';
import { AuditService } from '../../common/audit.service';
import { Actor, CurrentActor, Perms } from '../../common/auth/actor';
import { invoiceScope } from '../../common/auth/scope';
import { BadRequest, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from '../notifications/notifications.service';
import { renderInvoicePdf } from './invoice-pdf';
import { computeLine, computeTotals, D, fiscalYear, startOfDayUtc } from './money';

const itemSchema = z.object({
  description: z.string().trim().min(2).max(500),
  sacCode: z.string().trim().max(12).nullable().optional(),
  quantity: z.coerce.number().positive().max(1e6),
  unitPrice: z.coerce.number().min(0).max(1e12),
  discount: z.coerce.number().min(0).max(1e12).optional(),
  taxRateId: z.coerce.number().int().positive().nullable().optional(),
});
const invoiceSchema = z.object({
  clientId: z.string().uuid(),
  projectId: z.string().uuid().nullable().optional(),
  currencyCode: z.string().length(3),
  dueDate: z.coerce.date(),
  placeOfSupply: z.string().trim().max(100).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  terms: z.string().max(5000).nullable().optional(),
  items: z.array(itemSchema).min(1).max(100),
});
const invoiceUpdate = invoiceSchema.omit({ clientId: true }).partial();
const voidSchema = z.object({ reason: z.string().trim().min(5).max(500) });
export const invoiceList = listQuery({
  status: z.enum(INVOICE_STATUSES).optional(),
  clientId: z.string().uuid().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  private async buildItems(orgId: number, items: z.infer<typeof itemSchema>[]) {
    const taxIds = [...new Set(items.map((i) => i.taxRateId).filter(Boolean) as number[])];
    const taxes = await this.prisma.taxRate.findMany({ where: { id: { in: taxIds }, organizationId: orgId, isActive: true } });
    if (taxes.length !== taxIds.length) throw BadRequest('Unknown or inactive tax rate');
    const lines = items.map((i, idx) => {
      const tax = taxes.find((t) => t.id === i.taxRateId);
      let c;
      try {
        c = computeLine({ quantity: i.quantity, unitPrice: i.unitPrice, discount: i.discount ?? 0, taxRate: tax?.rate ?? 0 });
      } catch (e) {
        throw BadRequest(`Item ${idx + 1}: ${(e as Error).message}`);
      }
      return {
        description: i.description, sacCode: i.sacCode ?? null, quantity: D(i.quantity), unitPrice: D(i.unitPrice), discount: c.discount,
        taxRateId: tax?.id ?? null, taxName: tax?.name ?? null, taxType: tax?.type ?? null, taxRate: tax?.rate ?? D(0), taxAmount: c.taxAmount, lineTotal: c.lineTotal, sortOrder: idx,
      };
    });
    const totals = computeTotals(lines.map((l) => ({ quantity: l.quantity, unitPrice: l.unitPrice, discount: l.discount, taxRate: l.taxRate })));
    return { lines, totals };
  }

  async list(actor: Actor, q: z.infer<typeof invoiceList>) {
    const client = q.clientId ? await this.prisma.client.findFirst({ where: { publicId: q.clientId, organizationId: actor.orgId }, select: { id: true } }) : null;
    const where: Prisma.InvoiceWhereInput = {
      AND: [
        invoiceScope(actor),
        q.status ? { status: q.status } : {},
        client ? { clientId: client.id } : {},
        q.from || q.to ? { createdAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {},
        q.search ? { OR: [{ invoiceNumber: { contains: q.search } }, { client: { companyName: { contains: q.search } } }] } : {},
      ],
    };
    const sort = ['createdAt', 'issueDate', 'dueDate', 'total'].includes(q.sort ?? '') ? q.sort! : 'createdAt';
    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where, orderBy: { [sort]: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, invoiceNumber: true, status: true, currencyCode: true, issueDate: true, dueDate: true, total: true, amountPaid: true, balanceDue: true, createdAt: true,
          client: { select: { publicId: true, companyName: true } }, project: { select: { publicId: true, name: true } },
        },
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async findScoped(actor: Actor, publicId: string) {
    const inv = await this.prisma.invoice.findFirst({ where: { publicId, ...invoiceScope(actor) }, include: { items: { orderBy: { sortOrder: 'asc' } } } });
    if (!inv) throw NotFound('Invoice');
    return inv;
  }

  async get(actor: Actor, publicId: string) {
    const isStaff = actor.userType === 'STAFF';
    const inv = await this.prisma.invoice.findFirst({
      where: { publicId, ...invoiceScope(actor) },
      include: {
        items: { orderBy: { sortOrder: 'asc' } },
        client: { select: { publicId: true, companyName: true, email: true } },
        project: { select: { publicId: true, name: true } },
        statusHistory: isStaff ? { orderBy: { createdAt: 'asc' } } : false,
        payments: { orderBy: { createdAt: 'desc' }, select: { publicId: true, provider: true, providerPaymentId: true, amount: true, amountRefunded: true, currencyCode: true, status: true, method: true, capturedAt: true, verificationSource: true } },
      },
    });
    if (!inv) throw NotFound('Invoice');
    return inv;
  }

  async create(actor: Actor, dto: z.infer<typeof invoiceSchema>) {
    const client = await this.prisma.client.findFirst({ where: { publicId: dto.clientId, organizationId: actor.orgId, deletedAt: null } });
    if (!client) throw BadRequest('Unknown client');
    const project = dto.projectId ? await this.prisma.project.findFirst({ where: { publicId: dto.projectId, clientId: client.id } }) : null;
    if (dto.projectId && !project) throw BadRequest('Project does not belong to this client');
    const currency = await this.prisma.currency.findUnique({ where: { code: dto.currencyCode } });
    if (!currency?.isActive) throw BadRequest('Unsupported currency');
    const { lines, totals } = await this.buildItems(actor.orgId, dto.items);
    const inv = await this.prisma.invoice.create({
      data: {
        organizationId: actor.orgId, clientId: client.id, projectId: project?.id, currencyCode: dto.currencyCode, dueDate: dto.dueDate,
        placeOfSupply: dto.placeOfSupply ?? client.state, notes: dto.notes, terms: dto.terms ?? ((await this.prisma.systemSetting.findUnique({ where: { key: 'invoice.terms' } }))?.value as string | undefined),
        ...totals, balanceDue: totals.total, createdById: actor.userId, items: { create: lines },
        statusHistory: { create: { toStatus: 'DRAFT', changedById: actor.userId } },
      },
    });
    await this.audit.log(actor, 'invoice.create', 'invoice', inv.publicId, { total: totals.total.toString(), currency: dto.currencyCode });
    return this.get(actor, inv.publicId);
  }

  async update(actor: Actor, publicId: string, dto: z.infer<typeof invoiceUpdate>) {
    const inv = await this.findScoped(actor, publicId);
    if (inv.status !== 'DRAFT') throw Unprocessable('Issued invoices are immutable. Void it and create a new one, or record a credit/refund.');
    const { items, projectId, ...rest } = dto;
    const data: Prisma.InvoiceUncheckedUpdateInput = { ...rest };
    if (projectId !== undefined) {
      data.projectId = projectId ? (await this.prisma.project.findFirst({ where: { publicId: projectId, clientId: inv.clientId } }))?.id ?? null : null;
    }
    await this.prisma.$transaction(async (tx) => {
      if (items) {
        const { lines, totals } = await this.buildItems(actor.orgId, items);
        await tx.invoiceItem.deleteMany({ where: { invoiceId: inv.id } });
        await tx.invoiceItem.createMany({ data: lines.map((l) => ({ ...l, invoiceId: inv.id })) });
        Object.assign(data, totals, { balanceDue: totals.total });
      }
      await tx.invoice.update({ where: { id: inv.id }, data });
    });
    await this.audit.log(actor, 'invoice.update', 'invoice', publicId);
    return this.get(actor, publicId);
  }

  /** Issue: assign a gapless sequential number and freeze seller/buyer snapshots. */
  async issue(actor: Actor, publicId: string) {
    const inv = await this.findScoped(actor, publicId);
    if (inv.status !== 'DRAFT') throw Unprocessable('Only draft invoices can be issued');
    if (D(inv.total).lte(0)) throw Unprocessable('Invoice total must be greater than zero');
    const [org, client, prefixSetting] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({ where: { id: actor.orgId } }),
      this.prisma.client.findUniqueOrThrow({ where: { id: inv.clientId } }),
      this.prisma.systemSetting.findUnique({ where: { key: 'invoice.prefix' } }),
    ]);
    const prefix = String(prefixSetting?.value ?? 'TSR');
    const now = new Date();
    const fy = fiscalYear(now);

    const issued = await this.prisma.$transaction(async (tx) => {
      // Row-locked counter → no duplicate or skipped numbers under concurrency
      await tx.invoiceSequence.upsert({ where: { organizationId_prefix_fiscalYear: { organizationId: org.id, prefix, fiscalYear: fy } }, update: {}, create: { organizationId: org.id, prefix, fiscalYear: fy, nextNumber: 1 } });
      const seq = await tx.invoiceSequence.update({ where: { organizationId_prefix_fiscalYear: { organizationId: org.id, prefix, fiscalYear: fy } }, data: { nextNumber: { increment: 1 } } });
      const invoiceNumber = `${prefix}/${fy}/${String(seq.nextNumber - 1).padStart(4, '0')}`;
      const updated = await tx.invoice.update({
        where: { id: inv.id, status: 'DRAFT' },
        data: {
          invoiceNumber, status: 'ISSUED', issueDate: startOfDayUtc(now), issuedAt: now,
          sellerSnapshot: { name: org.name, legalName: org.legalName, addressLine1: org.addressLine1, addressLine2: org.addressLine2, city: org.city, state: org.state, postalCode: org.postalCode, countryCode: org.countryCode, gstin: org.gstin, email: org.email, phone: org.phone },
          billingSnapshot: { name: client.companyName, legalName: client.legalName, addressLine1: client.addressLine1, addressLine2: client.addressLine2, city: client.city, state: client.state, postalCode: client.postalCode, countryCode: client.countryCode, gstin: client.gstin, email: client.email },
        },
      });
      await tx.invoiceStatusHistory.create({ data: { invoiceId: inv.id, fromStatus: 'DRAFT', toStatus: 'ISSUED', changedById: actor.userId } });
      return updated;
    });
    await this.audit.log(actor, 'invoice.issue', 'invoice', publicId, { invoiceNumber: issued.invoiceNumber });
    const contacts = await this.prisma.clientContact.findMany({ where: { clientId: inv.clientId, userId: { not: null }, canViewBilling: true }, select: { userId: true } });
    await this.notifications.notify({
      userIds: contacts.map((c) => c.userId!),
      type: 'invoice.issued',
      title: `New invoice ${issued.invoiceNumber}`,
      body: `${issued.currencyCode} ${D(issued.total).toFixed(2)} due ${issued.dueDate?.toISOString().slice(0, 10)}`,
      link: `/client/invoices/${issued.publicId}`,
    });
    return this.get(actor, publicId);
  }

  async void(actor: Actor, publicId: string, reason: string) {
    const inv = await this.findScoped(actor, publicId);
    if (inv.status === 'VOID') throw Unprocessable('Invoice is already void');
    if (D(inv.amountPaid).gt(0)) throw Unprocessable('Invoices with payments cannot be voided. Refund the payments first.');
    await this.prisma.$transaction([
      this.prisma.invoice.update({ where: { id: inv.id }, data: { status: 'VOID', voidedAt: new Date(), voidReason: reason, balanceDue: 0 } }),
      this.prisma.invoiceStatusHistory.create({ data: { invoiceId: inv.id, fromStatus: inv.status, toStatus: 'VOID', note: reason, changedById: actor.userId } }),
      this.prisma.paymentOrder.updateMany({ where: { invoiceId: inv.id, status: { in: ['CREATED', 'ATTEMPTED'] } }, data: { status: 'EXPIRED' } }),
    ]);
    await this.audit.log(actor, 'invoice.void', 'invoice', publicId, { reason });
    return this.get(actor, publicId);
  }

  async removeDraft(actor: Actor, publicId: string) {
    const inv = await this.findScoped(actor, publicId);
    if (inv.status !== 'DRAFT') throw Unprocessable('Only drafts can be deleted');
    await this.prisma.invoice.delete({ where: { id: inv.id } });
    await this.audit.log(actor, 'invoice.delete_draft', 'invoice', publicId);
    return { ok: true };
  }

  async pdf(actor: Actor, publicId: string) {
    const inv = await this.findScoped(actor, publicId);
    if (inv.status === 'DRAFT' && actor.userType !== 'STAFF') throw NotFound('Invoice');
    // Drafts have no snapshot yet: build a temporary one for preview
    if (!inv.billingSnapshot) {
      const client = await this.prisma.client.findUniqueOrThrow({ where: { id: inv.clientId } });
      const org = await this.prisma.organization.findUniqueOrThrow({ where: { id: inv.organizationId } });
      inv.billingSnapshot = { name: client.companyName, addressLine1: client.addressLine1, city: client.city, state: client.state, countryCode: client.countryCode, gstin: client.gstin, email: client.email };
      inv.sellerSnapshot = { name: org.name, legalName: org.legalName, addressLine1: org.addressLine1, city: org.city, state: org.state, countryCode: org.countryCode, gstin: org.gstin, email: org.email };
    }
    return { buffer: await renderInvoicePdf(inv), filename: `${(inv.invoiceNumber ?? `draft-${inv.publicId.slice(0, 8)}`).replace(/\//g, '-')}.pdf` };
  }

  /** Scheduled: flag past-due invoices (worker). */
  async markOverdue() {
    const res = await this.prisma.invoice.updateMany({ where: { status: { in: ['ISSUED', 'PARTIALLY_PAID'] }, dueDate: { lt: startOfDayUtc(new Date()) }, amountPaid: 0 }, data: { status: 'OVERDUE' } });
    return res.count;
  }
}

@ApiTags('Finance · Invoices')
@Controller({ path: 'invoices', version: '1' })
export class InvoicesController {
  constructor(private readonly svc: InvoicesService) {}

  @Get() @Perms('invoice.read', 'invoice.read.own')
  list(@CurrentActor() a: Actor, @ZQuery(invoiceList) q: z.infer<typeof invoiceList>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('invoice.read', 'invoice.read.own')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Get(':id/pdf') @Perms('invoice.read', 'invoice.read.own')
  async pdf(@CurrentActor() a: Actor, @Param('id') id: string, @Res() res: Response) {
    const { buffer, filename } = await this.svc.pdf(a, id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buffer);
  }

  @Post() @Perms('invoice.manage') @ApiZodBody(invoiceSchema)
  create(@CurrentActor() a: Actor, @ZBody(invoiceSchema) dto: z.infer<typeof invoiceSchema>) { return this.svc.create(a, dto); }

  @Patch(':id') @Perms('invoice.manage') @ApiZodBody(invoiceUpdate)
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(invoiceUpdate) dto: z.infer<typeof invoiceUpdate>) { return this.svc.update(a, id, dto); }

  @Post(':id/issue') @Perms('invoice.manage')
  issue(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.issue(a, id); }

  @Post(':id/void') @Perms('invoice.manage') @ApiZodBody(voidSchema)
  void(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(voidSchema) b: { reason: string }) { return this.svc.void(a, id, b.reason); }

  @Delete(':id') @Perms('invoice.manage')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.removeDraft(a, id); }
}
