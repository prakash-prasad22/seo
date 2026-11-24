import { Controller, Get, Injectable, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { PAYOUT_METHODS, PAYOUT_STATUSES } from '@tsr/shared';
import { AuditService } from '../../common/audit.service';
import { Actor, can, CurrentActor, Perms } from '../../common/auth/actor';
import { payoutScope } from '../../common/auth/scope';
import { decryptString } from '../../common/crypto.util';
import { BadRequest, Forbidden, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from '../notifications/notifications.service';
import { D, ZERO } from './money';

const createSchema = z.object({
  freelancerId: z.string().uuid(),
  method: z.enum(PAYOUT_METHODS).default('BANK_TRANSFER'),
  notes: z.string().max(2000).optional(),
  items: z.array(z.object({ assignmentId: z.string().uuid(), amount: z.coerce.number().positive().max(1e12) })).min(1).max(50),
});
const paidSchema = z.object({ transactionReference: z.string().trim().min(4).max(191), paidAt: z.coerce.date().optional(), method: z.enum(PAYOUT_METHODS).optional() });
const reasonSchema = z.object({ reason: z.string().trim().min(5).max(500) });
const listSchema = listQuery({ status: z.enum(PAYOUT_STATUSES).optional(), freelancerId: z.string().uuid().optional() });

/**
 * Freelancer payouts are recorded manually in v1 (no automated disbursement/escrow).
 * Controls: create (payout.manage) → approve (payout.approve, different person) →
 * mark paid with bank/UPI transaction reference (payout.approve). Only "paid" writes the ledger.
 */
@Injectable()
export class PayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const fl = q.freelancerId ? await this.prisma.freelancerProfile.findUnique({ where: { publicId: q.freelancerId } }) : null;
    const where: Prisma.FreelancerPayoutWhereInput = { AND: [payoutScope(actor), q.status ? { status: q.status } : {}, fl ? { freelancerId: fl.id } : {}] };
    const [data, total] = await Promise.all([
      this.prisma.freelancerPayout.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: { freelancer: { select: { publicId: true, user: { select: { fullName: true } } } }, items: { include: { assignment: { select: { publicId: true, title: true } } } } },
      }),
      this.prisma.freelancerPayout.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async get(actor: Actor, publicId: string) {
    const p = await this.prisma.freelancerPayout.findFirst({
      where: { publicId, ...payoutScope(actor) },
      include: { freelancer: { select: { publicId: true, user: { select: { fullName: true, email: true } } } }, items: { include: { assignment: { select: { publicId: true, title: true, agreedAmount: true, currencyCode: true } } } } },
    });
    if (!p) throw NotFound('Payout');
    return p;
  }

  async create(actor: Actor, dto: z.infer<typeof createSchema>) {
    const fl = await this.prisma.freelancerProfile.findFirst({ where: { publicId: dto.freelancerId, user: { organizationId: actor.orgId } } });
    if (!fl) throw BadRequest('Unknown freelancer');
    const assignments = await this.prisma.freelancerAssignment.findMany({
      where: { publicId: { in: dto.items.map((i) => i.assignmentId) }, freelancerId: fl.id },
      include: { payoutItems: { include: { payout: { select: { status: true } } } } },
    });
    if (assignments.length !== new Set(dto.items.map((i) => i.assignmentId)).size) throw BadRequest('Assignments must belong to this freelancer');
    const currency = assignments[0].currencyCode;
    let total = ZERO;
    const items = dto.items.map((i) => {
      const a = assignments.find((x) => x.publicId === i.assignmentId)!;
      if (a.status !== 'COMPLETED') throw Unprocessable(`Assignment "${a.title}" is not completed`);
      if (a.currencyCode !== currency) throw Unprocessable('All items in a payout must share one currency');
      const committed = a.payoutItems.filter((p) => !['CANCELLED', 'FAILED'].includes(p.payout.status)).reduce((s, p) => s.add(p.amount), ZERO);
      const amount = D(i.amount);
      if (committed.add(amount).gt(a.agreedAmount)) throw Unprocessable(`"${a.title}": payout exceeds agreed amount (remaining ${D(a.agreedAmount).sub(committed).toFixed(2)})`);
      total = total.add(amount);
      return { assignmentId: a.id, amount };
    });
    const payout = await this.prisma.freelancerPayout.create({
      data: { organizationId: actor.orgId, freelancerId: fl.id, amount: total, currencyCode: currency, method: dto.method, notes: dto.notes, createdById: actor.userId, items: { create: items } },
    });
    await this.audit.log(actor, 'payout.create', 'payout', payout.publicId, { amount: total.toString(), currency });
    return this.get(actor, payout.publicId);
  }

  private async findForUpdate(actor: Actor, publicId: string) {
    const p = await this.prisma.freelancerPayout.findFirst({ where: { publicId, organizationId: actor.orgId }, include: { freelancer: true } });
    if (!p) throw NotFound('Payout');
    return p;
  }

  async approve(actor: Actor, publicId: string) {
    const p = await this.findForUpdate(actor, publicId);
    if (p.status !== 'PENDING') throw Unprocessable('Only pending payouts can be approved');
    // Segregation of duties: creator cannot approve their own payout (Super Admin may override)
    if (p.createdById === actor.userId && !actor.roles.includes('SUPER_ADMIN')) throw Forbidden('A different authorised user must approve this payout');
    await this.prisma.freelancerPayout.update({ where: { id: p.id }, data: { status: 'APPROVED', approvedById: actor.userId, approvedAt: new Date() } });
    await this.audit.log(actor, 'payout.approve', 'payout', publicId);
    return this.get(actor, publicId);
  }

  async markPaid(actor: Actor, publicId: string, dto: z.infer<typeof paidSchema>) {
    const p = await this.findForUpdate(actor, publicId);
    if (p.status !== 'APPROVED') throw Unprocessable('Payout must be approved before it can be marked paid');
    const dup = await this.prisma.freelancerPayout.findFirst({ where: { transactionReference: dto.transactionReference, status: 'PAID', id: { not: p.id } } });
    if (dup) throw Unprocessable('This transaction reference is already used by another payout');
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.freelancerPayout.updateMany({
        where: { id: p.id, status: 'APPROVED' },
        data: { status: 'PAID', paidAt: dto.paidAt ?? new Date(), transactionReference: dto.transactionReference, method: dto.method ?? p.method, verifiedById: actor.userId },
      });
      if (!updated.count) throw Unprocessable('Payout changed concurrently; refresh and retry');
      await tx.financialTransaction.create({
        data: {
          organizationId: p.organizationId, type: 'PAYOUT', direction: 'DEBIT', amount: p.amount, currencyCode: p.currencyCode, payoutId: p.id,
          description: `Freelancer payout ${p.publicId}`, referenceNumber: dto.transactionReference, occurredAt: dto.paidAt ?? new Date(), createdById: actor.userId,
        },
      });
    });
    await this.audit.log(actor, 'payout.paid', 'payout', publicId, { reference: dto.transactionReference, amount: p.amount.toString() });
    await this.notifications.notify({ userIds: [p.freelancer.userId], type: 'payout.paid', title: `Payout sent: ${p.currencyCode} ${D(p.amount).toFixed(2)}`, body: `Reference ${dto.transactionReference}`, link: '/freelancer/payouts' });
    return this.get(actor, publicId);
  }

  async cancel(actor: Actor, publicId: string, reason: string, status: 'CANCELLED' | 'FAILED') {
    const p = await this.findForUpdate(actor, publicId);
    if (!['PENDING', 'APPROVED'].includes(p.status)) throw Unprocessable(`Cannot mark a ${p.status.toLowerCase()} payout as ${status.toLowerCase()}`);
    await this.prisma.freelancerPayout.update({ where: { id: p.id }, data: { status, failureReason: reason } });
    await this.audit.log(actor, `payout.${status.toLowerCase()}`, 'payout', publicId, { reason });
    return this.get(actor, publicId);
  }

  /** Decrypted payout destination — only for approvers, always audited. */
  async payoutDetails(actor: Actor, publicId: string) {
    if (!can(actor, 'payout.approve')) throw Forbidden();
    const p = await this.findForUpdate(actor, publicId);
    await this.audit.log(actor, 'payout.details_viewed', 'payout', publicId);
    if (!p.freelancer.payoutDetailsEncrypted) return { details: null };
    return { details: JSON.parse(decryptString(p.freelancer.payoutDetailsEncrypted)) };
  }
}

@ApiTags('Finance · Payouts')
@Controller({ path: 'payouts', version: '1' })
export class PayoutsController {
  constructor(private readonly svc: PayoutsService) {}

  @Get() @Perms('payout.read', 'payout.read.own')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('payout.read', 'payout.read.own')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Get(':id/destination') @Perms('payout.approve')
  details(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.payoutDetails(a, id); }

  @Post() @Perms('payout.manage') @ApiZodBody(createSchema)
  create(@CurrentActor() a: Actor, @ZBody(createSchema) d: z.infer<typeof createSchema>) { return this.svc.create(a, d); }

  @Post(':id/approve') @Perms('payout.approve')
  approve(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.approve(a, id); }

  @Post(':id/mark-paid') @Perms('payout.approve') @ApiZodBody(paidSchema)
  paid(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(paidSchema) d: z.infer<typeof paidSchema>) { return this.svc.markPaid(a, id, d); }

  @Post(':id/cancel') @Perms('payout.manage') @ApiZodBody(reasonSchema)
  cancel(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(reasonSchema) d: { reason: string }) { return this.svc.cancel(a, id, d.reason, 'CANCELLED'); }

  @Post(':id/mark-failed') @Perms('payout.approve') @ApiZodBody(reasonSchema)
  failed(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(reasonSchema) d: { reason: string }) { return this.svc.cancel(a, id, d.reason, 'FAILED'); }
}
