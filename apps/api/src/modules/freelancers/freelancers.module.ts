import { Controller, Delete, Get, Injectable, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { AVAILABILITY, RATE_UNITS, SKILL_LEVELS, SUPPORTED_CURRENCIES } from '@tsr/shared';
import { AuditService } from '../../common/audit.service';
import { Actor, CurrentActor, Perms } from '../../common/auth/actor';
import { SessionService } from '../../common/auth/session.service';
import { decryptString, encryptString } from '../../common/crypto.util';
import { Forbidden, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from '../notifications/notifications.service';
import { FilesService } from '../storage/files.service';

const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const opt = (max: number) => z.string().trim().max(max).nullable().optional();

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: opt(32),
  headline: opt(200),
  introduction: z.string().trim().min(30).max(3000).optional(),
  country: z.string().trim().min(2).max(100).optional(),
  city: opt(100),
  experienceYears: z.coerce.number().int().min(0).max(60).optional(),
  availability: z.enum(AVAILABILITY).optional(),
  expectedRate: z.coerce.number().min(0).max(1e9).nullable().optional(),
  rateUnit: z.enum(RATE_UNITS).optional(),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).optional(),
  portfolioUrl: opt(500),
  skills: z.array(z.object({ name: z.string().trim().min(1).max(100), level: z.enum(SKILL_LEVELS).default('INTERMEDIATE') })).max(25).optional(),
  payoutDetails: z
    .object({
      method: z.enum(['BANK_TRANSFER', 'UPI', 'PAYPAL', 'WISE', 'OTHER']),
      accountName: z.string().max(160).optional(),
      accountNumber: z.string().max(40).optional(),
      ifsc: z.string().max(20).optional(),
      upiId: z.string().max(100).optional(),
      email: z.string().max(191).optional(),
      notes: z.string().max(500).optional(),
    })
    .optional(),
});
const portfolioSchema = z.object({ title: z.string().trim().min(2).max(200), description: opt(3000), url: opt(500) });
const decisionSchema = z.object({ reason: z.string().trim().max(500).optional() });
const listSchema = listQuery({ approvalStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED']).optional(), skill: z.string().max(120).optional() });

const mask = (v?: string) => (v && v.length > 4 ? `${'•'.repeat(Math.min(8, v.length - 4))}${v.slice(-4)}` : v);

@Injectable()
export class FreelancersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly notifications: NotificationsService,
    private readonly files: FilesService,
  ) {}

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const where: Prisma.FreelancerProfileWhereInput = {
      deletedAt: null,
      user: { organizationId: actor.orgId, deletedAt: null },
      ...(q.approvalStatus ? { approvalStatus: q.approvalStatus } : {}),
      ...(q.skill ? { skills: { some: { skill: { slug: q.skill } } } } : {}),
      ...(q.search ? { OR: [{ user: { fullName: { contains: q.search } } }, { user: { email: { contains: q.search } } }, { headline: { contains: q.search } }, { city: { contains: q.search } }] } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.freelancerProfile.findMany({
        where, orderBy: { createdAt: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, headline: true, country: true, city: true, experienceYears: true, availability: true, expectedRate: true, rateUnit: true, currencyCode: true, approvalStatus: true, createdAt: true,
          user: { select: { publicId: true, fullName: true, email: true, avatarUrl: true, emailVerifiedAt: true } },
          skills: { select: { level: true, skill: { select: { name: true } } } },
          _count: { select: { applications: true, assignments: true } },
        },
      }),
      this.prisma.freelancerProfile.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async get(actor: Actor, publicId: string) {
    const f = await this.prisma.freelancerProfile.findFirst({
      where: { publicId, user: { organizationId: actor.orgId } },
      include: {
        user: { select: { publicId: true, fullName: true, email: true, phone: true, avatarUrl: true, emailVerifiedAt: true, lastLoginAt: true, status: true } },
        skills: { include: { skill: true } },
        portfolioItems: true,
        applications: { orderBy: { createdAt: 'desc' }, take: 20, select: { publicId: true, status: true, createdAt: true, job: { select: { title: true, publicId: true } } } },
        assignments: { orderBy: { createdAt: 'desc' }, take: 20, select: { publicId: true, title: true, status: true, agreedAmount: true, currencyCode: true } },
      },
    });
    if (!f) throw NotFound('Freelancer');
    const resume = f.resumeFileId ? await this.prisma.storedFile.findUnique({ where: { id: f.resumeFileId } }) : null;
    const { payoutDetailsEncrypted, ...rest } = f;
    return { ...rest, resume: resume ? this.files.present(resume) : null, hasPayoutDetails: !!payoutDetailsEncrypted, payoutDetails: this.maskedPayout(payoutDetailsEncrypted) };
  }

  private maskedPayout(enc: string | null) {
    if (!enc) return null;
    try {
      const d = JSON.parse(decryptString(enc)) as Record<string, string>;
      return { ...d, accountNumber: mask(d.accountNumber), upiId: mask(d.upiId) };
    } catch {
      return null;
    }
  }

  async decide(actor: Actor, publicId: string, decision: 'APPROVED' | 'REJECTED' | 'SUSPENDED', reason?: string) {
    const f = await this.prisma.freelancerProfile.findFirst({ where: { publicId, user: { organizationId: actor.orgId } }, include: { user: true } });
    if (!f) throw NotFound('Freelancer');
    if (decision === 'APPROVED' && !f.user.emailVerifiedAt) throw Unprocessable('The freelancer must verify their email before approval');
    await this.prisma.freelancerProfile.update({
      where: { id: f.id },
      data: { approvalStatus: decision, approvedById: decision === 'APPROVED' ? actor.userId : undefined, approvedAt: decision === 'APPROVED' ? new Date() : undefined, rejectionReason: decision === 'APPROVED' ? null : reason ?? null },
    });
    await this.sessions.invalidateUserCache(f.userId);
    await this.audit.log(actor, `freelancer.${decision.toLowerCase()}`, 'freelancer', publicId, { reason });
    const titles = { APPROVED: 'Your freelancer profile has been approved 🎉', REJECTED: 'Update on your freelancer application', SUSPENDED: 'Your freelancer account has been suspended' };
    await this.notifications.notify({ userIds: [f.userId], type: 'freelancer.approved', title: titles[decision], body: decision === 'APPROVED' ? 'You can now apply for jobs and receive assignments.' : reason, link: '/freelancer/dashboard' });
    return this.get(actor, publicId);
  }

  // ---- Freelancer self-service ----
  private requireSelf(actor: Actor) {
    if (actor.userType !== 'FREELANCER' || !actor.freelancerId) throw Forbidden('Freelancer account required');
    return actor.freelancerId;
  }

  async myProfile(actor: Actor) {
    const id = this.requireSelf(actor);
    const f = await this.prisma.freelancerProfile.findUniqueOrThrow({
      where: { id },
      include: { user: { select: { fullName: true, email: true, phone: true, avatarUrl: true, emailVerifiedAt: true } }, skills: { include: { skill: true } }, portfolioItems: true },
    });
    const resume = f.resumeFileId ? await this.prisma.storedFile.findUnique({ where: { id: f.resumeFileId } }) : null;
    const { payoutDetailsEncrypted, ...rest } = f;
    return { ...rest, resume: resume ? this.files.present(resume) : null, payoutDetails: this.maskedPayout(payoutDetailsEncrypted) };
  }

  async updateProfile(actor: Actor, dto: z.infer<typeof profileSchema>) {
    const id = this.requireSelf(actor);
    const { fullName, phone, skills, payoutDetails, ...profile } = dto;
    await this.prisma.$transaction(async (tx) => {
      if (fullName !== undefined || phone !== undefined) await tx.user.update({ where: { id: actor.userId }, data: { fullName, phone } });
      const data: Prisma.FreelancerProfileUpdateInput = { ...profile };
      if (payoutDetails) data.payoutDetailsEncrypted = encryptString(JSON.stringify(payoutDetails));
      await tx.freelancerProfile.update({ where: { id }, data });
      if (skills) {
        await tx.freelancerSkill.deleteMany({ where: { freelancerId: id } });
        for (const s of skills) {
          const skill = await tx.skill.upsert({ where: { slug: slugify(s.name) }, update: {}, create: { name: s.name, slug: slugify(s.name) } });
          await tx.freelancerSkill.create({ data: { freelancerId: id, skillId: skill.id, level: s.level } });
        }
      }
    });
    await this.sessions.invalidateUserCache(actor.userId);
    await this.audit.log(actor, 'freelancer.profile_updated', 'freelancer', id, { ...dto, payoutDetails: payoutDetails ? '[REDACTED]' : undefined });
    return this.myProfile(actor);
  }

  async addPortfolio(actor: Actor, dto: z.infer<typeof portfolioSchema>) {
    const id = this.requireSelf(actor);
    const count = await this.prisma.freelancerPortfolioItem.count({ where: { freelancerId: id } });
    if (count >= 30) throw Unprocessable('Portfolio limit reached (30 items)');
    await this.prisma.freelancerPortfolioItem.create({ data: { ...dto, freelancerId: id } });
    return this.myProfile(actor);
  }

  async removePortfolio(actor: Actor, itemId: number) {
    const id = this.requireSelf(actor);
    const res = await this.prisma.freelancerPortfolioItem.deleteMany({ where: { id: itemId, freelancerId: id } });
    if (!res.count) throw NotFound('Portfolio item');
    return this.myProfile(actor);
  }

  async overview(actor: Actor) {
    const id = this.requireSelf(actor);
    const [profile, apps, assignments, paid, pending, unread] = await Promise.all([
      this.prisma.freelancerProfile.findUniqueOrThrow({ where: { id }, select: { approvalStatus: true, rejectionReason: true, headline: true } }),
      this.prisma.jobApplication.groupBy({ by: ['status'], where: { freelancerId: id }, _count: true }),
      this.prisma.freelancerAssignment.findMany({ where: { freelancerId: id, status: { notIn: ['COMPLETED', 'CANCELLED'] } }, orderBy: { dueDate: 'asc' }, take: 10, select: { publicId: true, title: true, status: true, dueDate: true, agreedAmount: true, currencyCode: true } }),
      this.prisma.freelancerPayout.groupBy({ by: ['currencyCode'], where: { freelancerId: id, status: 'PAID' }, _sum: { amount: true } }),
      this.prisma.freelancerPayout.groupBy({ by: ['currencyCode'], where: { freelancerId: id, status: { in: ['PENDING', 'APPROVED'] } }, _sum: { amount: true } }),
      this.prisma.notification.count({ where: { userId: actor.userId, readAt: null } }),
    ]);
    const completed = await this.prisma.freelancerAssignment.count({ where: { freelancerId: id, status: 'COMPLETED' } });
    return {
      profile,
      emailVerified: actor.emailVerified,
      applications: Object.fromEntries(apps.map((a) => [a.status, a._count])),
      activeAssignments: assignments,
      completedAssignments: completed,
      earnings: paid.map((p) => ({ currency: p.currencyCode, amount: p._sum.amount })),
      pendingPayouts: pending.map((p) => ({ currency: p.currencyCode, amount: p._sum.amount })),
      unreadNotifications: unread,
    };
  }
}

@ApiTags('Admin · Freelancers')
@Controller({ path: 'admin/freelancers', version: '1' })
export class FreelancersAdminController {
  constructor(private readonly svc: FreelancersService) {}

  @Get() @Perms('freelancer.read')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('freelancer.read')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Post(':id/approve') @Perms('freelancer.manage')
  approve(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.decide(a, id, 'APPROVED'); }

  @Post(':id/reject') @Perms('freelancer.manage') @ApiZodBody(decisionSchema)
  reject(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(decisionSchema) b: { reason?: string }) { return this.svc.decide(a, id, 'REJECTED', b.reason); }

  @Post(':id/suspend') @Perms('freelancer.manage') @ApiZodBody(decisionSchema)
  suspend(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(decisionSchema) b: { reason?: string }) { return this.svc.decide(a, id, 'SUSPENDED', b.reason); }
}

@ApiTags('Freelancer portal')
@Controller({ path: 'portal/freelancer', version: '1' })
export class FreelancerPortalController {
  constructor(private readonly svc: FreelancersService) {}

  @Get('overview') @Perms('freelancer.portal')
  overview(@CurrentActor() a: Actor) { return this.svc.overview(a); }

  /** Profile is available even before email verification/approval so applicants can complete it. */
  @Get('profile')
  profile(@CurrentActor() a: Actor) { return this.svc.myProfile(a); }

  @Patch('profile') @ApiZodBody(profileSchema)
  update(@CurrentActor() a: Actor, @ZBody(profileSchema) dto: z.infer<typeof profileSchema>) { return this.svc.updateProfile(a, dto); }

  @Post('portfolio') @ApiZodBody(portfolioSchema)
  addPortfolio(@CurrentActor() a: Actor, @ZBody(portfolioSchema) dto: z.infer<typeof portfolioSchema>) { return this.svc.addPortfolio(a, dto); }

  @Delete('portfolio/:id')
  removePortfolio(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.removePortfolio(a, Number(id)); }
}

@Module({ controllers: [FreelancersAdminController, FreelancerPortalController], providers: [FreelancersService] })
export class FreelancersModule {}
