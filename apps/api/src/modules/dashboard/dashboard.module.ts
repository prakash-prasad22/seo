import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Prisma } from '@tsr/db';
import { Actor, CurrentActor, Perms } from '../../common/auth/actor';
import { PrismaService } from '../../common/prisma.service';
import { ZQuery, z } from '../../common/zod';

const rangeSchema = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() });

/** Every number here is computed from database records — nothing is hardcoded. */
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(actor: Actor, q: z.infer<typeof rangeSchema>) {
    const now = new Date();
    const to = q.to ?? now;
    const from = q.from ?? new Date(to.getTime() - 30 * 24 * 3600 * 1000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const org = actor.orgId;
    const range = { gte: from, lte: to };

    const [
      totalLeads, newLeads, totalClients, activeClients, activeProjects, completedProjects, completedInRange, totalFreelancers,
      pendingFreelancers, pendingApplications, revenueMonth, revenueRange, refundsMonth, pending, openTickets,
    ] = await Promise.all([
      this.prisma.lead.count({ where: { organizationId: org, deletedAt: null } }),
      this.prisma.lead.count({ where: { organizationId: org, deletedAt: null, createdAt: range } }),
      this.prisma.client.count({ where: { organizationId: org, deletedAt: null } }),
      this.prisma.client.count({ where: { organizationId: org, deletedAt: null, status: 'ACTIVE' } }),
      this.prisma.project.count({ where: { organizationId: org, deletedAt: null, status: { in: ['PLANNING', 'IN_PROGRESS', 'CLIENT_REVIEW'] } } }),
      this.prisma.project.count({ where: { organizationId: org, deletedAt: null, status: 'COMPLETED' } }),
      this.prisma.project.count({ where: { organizationId: org, deletedAt: null, status: 'COMPLETED', completedAt: range } }),
      this.prisma.freelancerProfile.count({ where: { deletedAt: null, approvalStatus: 'APPROVED', user: { organizationId: org } } }),
      this.prisma.freelancerProfile.count({ where: { deletedAt: null, approvalStatus: 'PENDING', user: { organizationId: org } } }),
      this.prisma.jobApplication.count({ where: { job: { organizationId: org }, status: { in: ['SUBMITTED', 'UNDER_REVIEW'] } } }),
      this.prisma.payment.groupBy({ by: ['currencyCode'], where: { organizationId: org, status: { in: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'] }, capturedAt: { gte: monthStart } }, _sum: { amount: true } }),
      this.prisma.payment.groupBy({ by: ['currencyCode'], where: { organizationId: org, status: { in: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'] }, capturedAt: range }, _sum: { amount: true } }),
      this.prisma.financialTransaction.groupBy({ by: ['currencyCode'], where: { organizationId: org, type: 'REFUND', occurredAt: { gte: monthStart } }, _sum: { amount: true } }),
      this.prisma.invoice.groupBy({ by: ['currencyCode'], where: { organizationId: org, status: { in: ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'] } }, _sum: { balanceDue: true }, _count: true }),
      this.prisma.supportTicket.count({ where: { organizationId: org, status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    ]);

    const refundBy = new Map(refundsMonth.map((r) => [r.currencyCode, r._sum.amount ?? new Prisma.Decimal(0)]));
    const [leadsByDay, revenueByMonth, projectsByStatus, leadsByStatus, leadsBySource, recentLeads, upcoming] = await Promise.all([
      this.prisma.$queryRaw<{ day: Date; count: bigint }[]>`
        SELECT DATE(created_at_utc) AS day, COUNT(*) AS count FROM (
          SELECT createdAt AS created_at_utc FROM leads WHERE organizationId = ${org} AND deletedAt IS NULL AND createdAt BETWEEN ${from} AND ${to}
        ) t GROUP BY DATE(created_at_utc) ORDER BY day`,
      this.prisma.$queryRaw<{ month: string; currencyCode: string; total: Prisma.Decimal }[]>`
        SELECT DATE_FORMAT(capturedAt, '%Y-%m') AS month, currencyCode, SUM(amount) AS total FROM payments
        WHERE organizationId = ${org} AND status IN ('CAPTURED','PARTIALLY_REFUNDED','REFUNDED') AND capturedAt >= ${new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1))}
        GROUP BY month, currencyCode ORDER BY month`,
      this.prisma.project.groupBy({ by: ['status'], where: { organizationId: org, deletedAt: null }, _count: true }),
      this.prisma.lead.groupBy({ by: ['status'], where: { organizationId: org, deletedAt: null, createdAt: range }, _count: true }),
      this.prisma.lead.groupBy({ by: ['sourceId'], where: { organizationId: org, deletedAt: null, createdAt: range }, _count: true }),
      this.prisma.lead.findMany({ where: { organizationId: org, deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 6, select: { publicId: true, fullName: true, serviceInterest: true, status: true, createdAt: true } }),
      this.prisma.project.findMany({ where: { organizationId: org, deletedAt: null, status: { in: ['PLANNING', 'IN_PROGRESS', 'CLIENT_REVIEW'] }, dueDate: { not: null } }, orderBy: { dueDate: 'asc' }, take: 6, select: { publicId: true, name: true, dueDate: true, progress: true, status: true, client: { select: { companyName: true } } } }),
    ]);
    const sources = await this.prisma.leadSource.findMany({ where: { organizationId: org } });
    const srcName = new Map(sources.map((s) => [s.id, s.name]));

    return {
      range: { from, to },
      cards: {
        totalLeads, newLeads, totalClients, activeClients, activeProjects, completedProjects, completedInRange, totalFreelancers,
        pendingFreelancerApprovals: pendingFreelancers, pendingJobApplications: pendingApplications, openTickets,
        monthlyRevenue: revenueMonth.map((r) => ({ currency: r.currencyCode, gross: r._sum.amount, refunds: refundBy.get(r.currencyCode) ?? 0, net: (r._sum.amount ?? new Prisma.Decimal(0)).sub(refundBy.get(r.currencyCode) ?? 0) })),
        revenueInRange: revenueRange.map((r) => ({ currency: r.currencyCode, amount: r._sum.amount })),
        pendingPayments: pending.map((p) => ({ currency: p.currencyCode, amount: p._sum.balanceDue, invoices: p._count })),
      },
      charts: {
        leadsByDay: leadsByDay.map((r) => ({ day: new Date(r.day).toISOString().slice(0, 10), count: Number(r.count) })),
        revenueByMonth: revenueByMonth.map((r) => ({ month: r.month, currency: r.currencyCode, total: Number(r.total) })),
        projectsByStatus: projectsByStatus.map((p) => ({ status: p.status, count: p._count })),
        leadsByStatus: leadsByStatus.map((l) => ({ status: l.status, count: l._count })),
        leadsBySource: leadsBySource.map((l) => ({ source: l.sourceId ? srcName.get(l.sourceId) ?? 'Unknown' : 'Unknown', count: l._count })),
      },
      recentLeads,
      upcomingDeadlines: upcoming,
    };
  }
}

@ApiTags('Admin · Dashboard')
@Controller({ path: 'admin/dashboard', version: '1' })
export class DashboardController {
  constructor(private readonly svc: DashboardService) {}
  @Get() @Perms('dashboard.view')
  summary(@CurrentActor() a: Actor, @ZQuery(rangeSchema) q: z.infer<typeof rangeSchema>) { return this.svc.summary(a, q); }
}

@Module({ controllers: [DashboardController], providers: [DashboardService] })
export class DashboardModule {}
