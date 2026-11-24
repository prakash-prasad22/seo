import { Controller, Delete, Get, Injectable, Module, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { ApplicationStatus, Prisma } from '@tsr/db';
import { APPLICATION_STATUSES, ASSIGNMENT_STATUSES, JOB_STATUSES, jobApplicationSchema, SKILL_LEVELS, submissionSchema, SUPPORTED_CURRENCIES, type JobApplicationInput, type SubmissionInput } from '@tsr/shared';
import { randomBytes } from 'crypto';
import { AuditService } from '../../common/audit.service';
import { Actor, AuthedRequest, can, CurrentActor, Perms } from '../../common/auth/actor';
import { assignmentScope } from '../../common/auth/scope';
import { BadRequest, Conflict, Forbidden, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { CacheService } from '../../common/redis.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from '../notifications/notifications.service';
import { QueueService } from '../queue/queue.module';
import { FilesService } from '../storage/files.service';

const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 170);
const opt = (max: number) => z.string().trim().max(max).nullable().optional();
const money = z.coerce.number().min(0).max(1e12);

const jobSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  projectId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(4).max(200),
  description: z.string().trim().min(30).max(100_000),
  requirements: opt(20000),
  budgetType: z.enum(['FIXED', 'HOURLY']).optional(),
  budgetMin: money.nullable().optional(),
  budgetMax: money.nullable().optional(),
  currencyCode: z.enum(SUPPORTED_CURRENCIES).optional(),
  experienceLevel: z.enum(SKILL_LEVELS).optional(),
  locationType: z.enum(['REMOTE', 'ONSITE', 'HYBRID']).optional(),
  status: z.enum(JOB_STATUSES).optional(),
  applicationDeadline: z.coerce.date().nullable().optional(),
  maxAssignees: z.coerce.number().int().min(1).max(100).optional(),
  skillIds: z.array(z.coerce.number().int().positive()).max(20).optional(),
});
const jobList = listQuery({ status: z.enum(JOB_STATUSES).optional(), categoryId: z.coerce.number().int().optional() });
const appList = listQuery({ status: z.enum(APPLICATION_STATUSES).optional(), jobId: z.string().uuid().optional() });
const appStatusSchema = z.object({ status: z.enum(['UNDER_REVIEW', 'SHORTLISTED', 'REJECTED']), note: z.string().trim().max(500).optional() });
const assignmentCore = {
  title: z.string().trim().min(3).max(200).optional(),
  description: opt(10000),
  agreedAmount: money,
  currencyCode: z.enum(SUPPORTED_CURRENCIES),
  dueDate: z.coerce.date().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  contractTerms: z.string().trim().min(20).max(50000).optional(),
};
const selectSchema = z.object(assignmentCore);
const directAssignSchema = z.object({ ...assignmentCore, freelancerId: z.string().uuid(), title: z.string().trim().min(3).max(200) });
const assignmentUpdate = z.object({ status: z.enum(ASSIGNMENT_STATUSES).optional(), dueDate: z.coerce.date().nullable().optional(), description: opt(10000) });
const assignmentList = listQuery({ status: z.enum(ASSIGNMENT_STATUSES).optional(), freelancerId: z.string().uuid().optional() });
const reviewSchema = z.object({ note: z.string().trim().max(5000).optional() });
const revisionSchema = z.object({ reason: z.string().trim().min(10).max(5000) });
const contractSchema = z.object({ terms: z.string().trim().min(20).max(50000), startDate: z.coerce.date().nullable().optional(), endDate: z.coerce.date().nullable().optional() });

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly files: FilesService,
    private readonly cache: CacheService,
    private readonly queue: QueueService,
  ) {}

  private async invalidate() {
    await this.cache.invalidatePrefix('public:job');
    await this.queue.revalidateWeb(['careers']);
  }

  private async projectId(actor: Actor, publicId?: string | null) {
    if (publicId === undefined) return undefined;
    if (publicId === null) return null;
    const p = await this.prisma.project.findFirst({ where: { publicId, organizationId: actor.orgId } });
    if (!p) throw BadRequest('Unknown project');
    return p.id;
  }

  // ---- Jobs (admin) -----------------------------------------------------------
  async listJobs(actor: Actor, q: z.infer<typeof jobList>) {
    const where: Prisma.JobWhereInput = {
      organizationId: actor.orgId, deletedAt: null,
      ...(q.status ? { status: q.status } : {}), ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.search ? { title: { contains: q.search } } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.job.findMany({
        where, orderBy: { createdAt: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: { category: { select: { name: true } }, _count: { select: { applications: true, assignments: true } } },
      }),
      this.prisma.job.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async getJob(actor: Actor, publicId: string) {
    const job = await this.prisma.job.findFirst({
      where: { publicId, organizationId: actor.orgId, deletedAt: null },
      include: { category: true, skills: { include: { skill: true } }, project: { select: { publicId: true, name: true } }, _count: { select: { applications: true } } },
    });
    if (!job) throw NotFound('Job');
    return job;
  }

  async createJob(actor: Actor, dto: z.infer<typeof jobSchema>) {
    const { skillIds, projectId, ...rest } = dto;
    if (rest.budgetMin != null && rest.budgetMax != null && rest.budgetMin > rest.budgetMax) throw BadRequest('Minimum budget exceeds maximum');
    const job = await this.prisma.job.create({
      data: {
        ...rest,
        organizationId: actor.orgId,
        projectId: await this.projectId(actor, projectId),
        slug: `${slugify(dto.title)}-${randomBytes(2).toString('hex')}`,
        createdById: actor.userId,
        publishedAt: dto.status === 'OPEN' ? new Date() : null,
        skills: { create: (skillIds ?? []).map((skillId) => ({ skillId })) },
      },
    });
    await this.audit.log(actor, 'job.create', 'job', job.publicId);
    await this.invalidate();
    return this.getJob(actor, job.publicId);
  }

  async updateJob(actor: Actor, publicId: string, dto: Partial<z.infer<typeof jobSchema>>) {
    const job = await this.getJob(actor, publicId);
    const { skillIds, projectId, ...rest } = dto;
    await this.prisma.job.update({
      where: { id: job.id },
      data: {
        ...rest,
        projectId: await this.projectId(actor, projectId),
        ...(dto.status === 'OPEN' && !job.publishedAt ? { publishedAt: new Date() } : {}),
        ...(skillIds ? { skills: { deleteMany: {}, create: skillIds.map((skillId) => ({ skillId })) } } : {}),
      },
    });
    await this.audit.log(actor, 'job.update', 'job', publicId, dto);
    await this.invalidate();
    return this.getJob(actor, publicId);
  }

  async removeJob(actor: Actor, publicId: string) {
    const job = await this.getJob(actor, publicId);
    await this.prisma.job.update({ where: { id: job.id }, data: { deletedAt: new Date(), status: 'CANCELLED' } });
    await this.audit.log(actor, 'job.delete', 'job', publicId);
    await this.invalidate();
    return { ok: true };
  }

  // ---- Applications -------------------------------------------------------------
  async listApplications(actor: Actor, q: z.infer<typeof appList>) {
    const job = q.jobId ? await this.prisma.job.findFirst({ where: { publicId: q.jobId, organizationId: actor.orgId } }) : null;
    const where: Prisma.JobApplicationWhereInput = {
      job: { organizationId: actor.orgId }, ...(q.status ? { status: q.status } : {}), ...(job ? { jobId: job.id } : {}),
      ...(q.search ? { freelancer: { user: { fullName: { contains: q.search } } } } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.jobApplication.findMany({
        where, orderBy: { createdAt: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: {
          job: { select: { publicId: true, title: true } },
          freelancer: { select: { publicId: true, experienceYears: true, country: true, user: { select: { fullName: true, email: true, avatarUrl: true } }, skills: { select: { skill: { select: { name: true } } } } } },
          assignment: { select: { publicId: true } },
        },
      }),
      this.prisma.jobApplication.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async getApplication(actor: Actor, publicId: string) {
    const scope = can(actor, 'application.read') ? { job: { organizationId: actor.orgId } } : { freelancerId: actor.freelancerId ?? -1 };
    const a = await this.prisma.jobApplication.findFirst({
      where: { publicId, ...scope },
      include: {
        job: { select: { publicId: true, title: true, slug: true, budgetMin: true, budgetMax: true, currencyCode: true } },
        freelancer: { select: { publicId: true, headline: true, introduction: true, experienceYears: true, country: true, city: true, portfolioUrl: true, user: { select: { fullName: true, email: true } } } },
        history: { orderBy: { createdAt: 'asc' } },
        assignment: { select: { publicId: true, status: true } },
      },
    });
    if (!a) throw NotFound('Application');
    return a;
  }

  private async transitionApp(tx: Prisma.TransactionClient, appId: number, from: ApplicationStatus, to: ApplicationStatus, actorId: number | null, note?: string) {
    await tx.jobApplication.update({ where: { id: appId }, data: { status: to } });
    await tx.applicationStatusHistory.create({ data: { applicationId: appId, fromStatus: from, toStatus: to, note, changedById: actorId } });
  }

  async setApplicationStatus(actor: Actor, publicId: string, dto: z.infer<typeof appStatusSchema>) {
    const app = await this.prisma.jobApplication.findFirst({ where: { publicId, job: { organizationId: actor.orgId } }, include: { freelancer: true, job: true } });
    if (!app) throw NotFound('Application');
    if (['SELECTED', 'WITHDRAWN'].includes(app.status)) throw Unprocessable(`Application is already ${app.status.toLowerCase()}`);
    await this.prisma.$transaction((tx) => this.transitionApp(tx, app.id, app.status, dto.status, actor.userId, dto.note));
    await this.audit.log(actor, 'application.status', 'application', publicId, { from: app.status, to: dto.status });
    await this.notifications.notify({ userIds: [app.freelancer.userId], type: 'application.updated', title: `Application update: ${app.job.title}`, body: `Status: ${dto.status.replace(/_/g, ' ').toLowerCase()}`, link: '/freelancer/applications' });
    return this.getApplication(actor, publicId);
  }

  /** Select an applicant → creates the assignment (and optional contract) atomically. */
  async selectApplicant(actor: Actor, publicId: string, dto: z.infer<typeof selectSchema>) {
    const app = await this.prisma.jobApplication.findFirst({ where: { publicId, job: { organizationId: actor.orgId } }, include: { freelancer: true, job: true } });
    if (!app) throw NotFound('Application');
    if (app.status === 'SELECTED') throw Conflict('Applicant is already selected');
    if (app.status === 'WITHDRAWN') throw Unprocessable('Applicant withdrew this application');
    if (app.freelancer.approvalStatus !== 'APPROVED') throw Unprocessable('Freelancer must be approved before assignment');
    const projectId = (await this.projectId(actor, dto.projectId)) ?? app.job.projectId;

    const assignment = await this.prisma.$transaction(async (tx) => {
      const selected = await tx.freelancerAssignment.count({ where: { jobId: app.jobId, status: { not: 'CANCELLED' } } });
      if (selected >= app.job.maxAssignees) throw Unprocessable(`This job allows ${app.job.maxAssignees} assignee(s) and is already filled`);
      await this.transitionApp(tx, app.id, app.status, 'SELECTED', actor.userId, 'Selected for assignment');
      const assignment = await tx.freelancerAssignment.create({
        data: {
          organizationId: actor.orgId, freelancerId: app.freelancerId, jobId: app.jobId, applicationId: app.id, projectId,
          title: dto.title ?? app.job.title, description: dto.description, agreedAmount: dto.agreedAmount, currencyCode: dto.currencyCode, dueDate: dto.dueDate, assignedById: actor.userId,
          ...(dto.contractTerms ? { contract: { create: { freelancerId: app.freelancerId, terms: dto.contractTerms, amount: dto.agreedAmount, currencyCode: dto.currencyCode, status: 'SENT', sentAt: new Date(), createdById: actor.userId } } } : {}),
        },
      });
      if (projectId) {
        await tx.projectMember.upsert({ where: { projectId_userId: { projectId, userId: app.freelancer.userId } }, update: {}, create: { projectId, userId: app.freelancer.userId, role: 'FREELANCER' } });
      }
      if (selected + 1 >= app.job.maxAssignees) await tx.job.update({ where: { id: app.jobId }, data: { status: 'FILLED' } });
      return assignment;
    });
    await this.audit.log(actor, 'application.select', 'application', publicId, { assignment: assignment.publicId, amount: dto.agreedAmount, currency: dto.currencyCode });
    await this.notifications.notify({ userIds: [app.freelancer.userId], type: 'assignment.created', title: `You've been selected: ${app.job.title}`, body: dto.contractTerms ? 'Please review and accept the contract.' : undefined, link: `/freelancer/assignments/${assignment.publicId}` });
    await this.invalidate();
    return { assignmentId: assignment.publicId };
  }

  // ---- Freelancer: browse & apply ------------------------------------------------
  async openJobs(actor: Actor, q: z.infer<typeof jobList>) {
    const where: Prisma.JobWhereInput = {
      organizationId: actor.orgId, status: 'OPEN', deletedAt: null,
      OR: [{ applicationDeadline: null }, { applicationDeadline: { gt: new Date() } }],
      ...(q.categoryId ? { categoryId: q.categoryId } : {}),
      ...(q.search ? { title: { contains: q.search } } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.job.findMany({
        where, orderBy: { publishedAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, title: true, slug: true, description: true, budgetType: true, budgetMin: true, budgetMax: true, currencyCode: true, experienceLevel: true, locationType: true, applicationDeadline: true, publishedAt: true,
          category: { select: { name: true } }, skills: { select: { skill: { select: { name: true } } } },
          applications: { where: { freelancerId: actor.freelancerId ?? -1 }, select: { publicId: true, status: true } },
        },
      }),
      this.prisma.job.count({ where }),
    ]);
    return paginated(data.map(({ applications, description, ...j }) => ({ ...j, excerpt: description.slice(0, 280), myApplication: applications[0] ?? null })), total, q);
  }

  async apply(actor: Actor, jobPublicId: string, dto: JobApplicationInput) {
    if (!actor.freelancerId || !actor.freelancerApproved) throw Forbidden('Your profile must be approved before applying');
    const job = await this.prisma.job.findFirst({ where: { publicId: jobPublicId, organizationId: actor.orgId, deletedAt: null } });
    if (!job || job.status !== 'OPEN') throw NotFound('Open job');
    if (job.applicationDeadline && job.applicationDeadline < new Date()) throw Unprocessable('The application deadline has passed');
    const existing = await this.prisma.jobApplication.findUnique({ where: { jobId_freelancerId: { jobId: job.id, freelancerId: actor.freelancerId } } });
    if (existing) throw Conflict('You have already applied to this job');
    try {
      const app = await this.prisma.jobApplication.create({
        data: { ...dto, jobId: job.id, freelancerId: actor.freelancerId, history: { create: { toStatus: 'SUBMITTED', changedById: actor.userId } } },
      });
      await this.audit.log(actor, 'application.create', 'application', app.publicId, { job: jobPublicId });
      const reviewers = await this.notifications.staffWith(actor.orgId, ['application.manage']);
      await this.notifications.notify({ userIds: reviewers, type: 'application.updated', title: `New application for ${job.title}`, body: actor.fullName, link: `/admin/applications/${app.publicId}`, email: false });
      return { id: app.publicId };
    } catch (e) {
      // Unique (jobId, freelancerId) race → duplicate
      if ((e as { code?: string }).code === 'P2002') throw Conflict('You have already applied to this job');
      throw e;
    }
  }

  async myApplications(actor: Actor, q: z.infer<typeof appList>) {
    const where: Prisma.JobApplicationWhereInput = { freelancerId: actor.freelancerId ?? -1, ...(q.status ? { status: q.status } : {}) };
    const [data, total] = await Promise.all([
      this.prisma.jobApplication.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: { job: { select: { publicId: true, title: true, slug: true, status: true } }, history: { orderBy: { createdAt: 'asc' } }, assignment: { select: { publicId: true } } },
      }),
      this.prisma.jobApplication.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async withdraw(actor: Actor, publicId: string) {
    const app = await this.prisma.jobApplication.findFirst({ where: { publicId, freelancerId: actor.freelancerId ?? -1 } });
    if (!app) throw NotFound('Application');
    if (['SELECTED', 'REJECTED', 'WITHDRAWN'].includes(app.status)) throw Unprocessable(`Cannot withdraw a ${app.status.toLowerCase()} application`);
    await this.prisma.$transaction((tx) => this.transitionApp(tx, app.id, app.status, 'WITHDRAWN', actor.userId, 'Withdrawn by freelancer'));
    await this.audit.log(actor, 'application.withdraw', 'application', publicId);
    return { ok: true };
  }

  // ---- Assignments ------------------------------------------------------------------
  async listAssignments(actor: Actor, q: z.infer<typeof assignmentList>) {
    const fl = q.freelancerId ? await this.prisma.freelancerProfile.findUnique({ where: { publicId: q.freelancerId } }) : null;
    const where: Prisma.FreelancerAssignmentWhereInput = { AND: [assignmentScope(actor), q.status ? { status: q.status } : {}, fl ? { freelancerId: fl.id } : {}, q.search ? { title: { contains: q.search } } : {}] };
    const [data, total] = await Promise.all([
      this.prisma.freelancerAssignment.findMany({
        where, orderBy: { createdAt: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        include: {
          freelancer: { select: { publicId: true, user: { select: { fullName: true } } } },
          project: { select: { publicId: true, name: true } },
          contract: { select: { publicId: true, status: true } },
          _count: { select: { submissions: true } },
        },
      }),
      this.prisma.freelancerAssignment.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async getAssignment(actor: Actor, publicId: string) {
    const a = await this.prisma.freelancerAssignment.findFirst({
      where: { publicId, ...assignmentScope(actor) },
      include: {
        freelancer: { select: { publicId: true, userId: true, user: { select: { fullName: true, email: true } } } },
        job: { select: { publicId: true, title: true } },
        project: { select: { publicId: true, name: true } },
        contract: true,
        submissions: { orderBy: { version: 'desc' }, include: { files: { include: { file: true } }, revisions: true, task: { select: { publicId: true, title: true } } } },
        payoutItems: { include: { payout: { select: { publicId: true, status: true, paidAt: true } } } },
      },
    });
    if (!a) throw NotFound('Assignment');
    const paid = a.payoutItems.filter((p) => p.payout.status === 'PAID').reduce((s, p) => s + Number(p.amount), 0);
    return {
      ...a,
      paidAmount: paid,
      submissions: a.submissions.map((s) => ({ ...s, files: s.files.map((f) => this.files.present(f.file)) })),
      canManage: can(actor, 'assignment.manage'),
    };
  }

  async directAssign(actor: Actor, dto: z.infer<typeof directAssignSchema>) {
    const f = await this.prisma.freelancerProfile.findFirst({ where: { publicId: dto.freelancerId, user: { organizationId: actor.orgId } } });
    if (!f) throw BadRequest('Unknown freelancer');
    if (f.approvalStatus !== 'APPROVED') throw Unprocessable('Freelancer must be approved before assignment');
    const projectId = await this.projectId(actor, dto.projectId);
    const assignment = await this.prisma.$transaction(async (tx) => {
      const a = await tx.freelancerAssignment.create({
        data: {
          organizationId: actor.orgId, freelancerId: f.id, projectId, title: dto.title, description: dto.description, agreedAmount: dto.agreedAmount, currencyCode: dto.currencyCode, dueDate: dto.dueDate, assignedById: actor.userId,
          ...(dto.contractTerms ? { contract: { create: { freelancerId: f.id, terms: dto.contractTerms, amount: dto.agreedAmount, currencyCode: dto.currencyCode, status: 'SENT', sentAt: new Date(), createdById: actor.userId } } } : {}),
        },
      });
      if (projectId) await tx.projectMember.upsert({ where: { projectId_userId: { projectId, userId: f.userId } }, update: {}, create: { projectId, userId: f.userId, role: 'FREELANCER' } });
      return a;
    });
    await this.audit.log(actor, 'assignment.create', 'assignment', assignment.publicId, { freelancer: dto.freelancerId, amount: dto.agreedAmount });
    await this.notifications.notify({ userIds: [f.userId], type: 'assignment.created', title: `New assignment: ${dto.title}`, link: `/freelancer/assignments/${assignment.publicId}` });
    return this.getAssignment(actor, assignment.publicId);
  }

  async updateAssignment(actor: Actor, publicId: string, dto: z.infer<typeof assignmentUpdate>) {
    const a = await this.prisma.freelancerAssignment.findFirst({ where: { publicId, organizationId: actor.orgId }, include: { freelancer: true } });
    if (!a) throw NotFound('Assignment');
    await this.prisma.freelancerAssignment.update({
      where: { id: a.id },
      data: { ...dto, ...(dto.status === 'COMPLETED' && a.status !== 'COMPLETED' ? { completedAt: new Date() } : {}) },
    });
    await this.audit.log(actor, 'assignment.update', 'assignment', publicId, dto);
    if (dto.status && dto.status !== a.status) {
      await this.notifications.notify({ userIds: [a.freelancer.userId], type: 'assignment.created', title: `Assignment ${a.title} is now ${dto.status.toLowerCase().replace(/_/g, ' ')}`, link: `/freelancer/assignments/${publicId}` });
    }
    return this.getAssignment(actor, publicId);
  }

  async start(actor: Actor, publicId: string) {
    const a = await this.prisma.freelancerAssignment.findFirst({ where: { publicId, freelancerId: actor.freelancerId ?? -1 }, include: { contract: true } });
    if (!a) throw NotFound('Assignment');
    if (a.contract && a.contract.status !== 'ACCEPTED') throw Unprocessable('Accept the contract before starting work');
    if (a.status !== 'ASSIGNED') throw Unprocessable('Assignment already started');
    await this.prisma.freelancerAssignment.update({ where: { id: a.id }, data: { status: 'IN_PROGRESS', startedAt: new Date() } });
    await this.audit.log(actor, 'assignment.start', 'assignment', publicId);
    return this.getAssignment(actor, publicId);
  }

  async submit(actor: Actor, publicId: string, dto: SubmissionInput) {
    const a = await this.prisma.freelancerAssignment.findFirst({ where: { publicId, freelancerId: actor.freelancerId ?? -1 }, include: { contract: true } });
    if (!a) throw NotFound('Assignment');
    if (!['ASSIGNED', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(a.status)) throw Unprocessable(`Cannot submit work for a ${a.status.toLowerCase()} assignment`);
    if (a.contract && a.contract.status !== 'ACCEPTED') throw Unprocessable('Accept the contract before submitting work');
    const fileIds = await this.files.ownedFileIds(actor, dto.fileIds);
    const task = dto.taskId && a.projectId ? await this.prisma.task.findFirst({ where: { publicId: dto.taskId, projectId: a.projectId } }) : null;
    const submission = await this.prisma.$transaction(async (tx) => {
      const last = await tx.taskSubmission.findFirst({ where: { assignmentId: a.id }, orderBy: { version: 'desc' } });
      const s = await tx.taskSubmission.create({
        data: { assignmentId: a.id, taskId: task?.id, submittedById: actor.userId, version: (last?.version ?? 0) + 1, notes: dto.notes, deliverableUrl: dto.deliverableUrl || null, files: { create: fileIds.map((fileId) => ({ fileId })) } },
      });
      await tx.taskRevision.updateMany({ where: { submission: { assignmentId: a.id }, resolvedAt: null }, data: { resolvedAt: new Date() } });
      await tx.freelancerAssignment.update({ where: { id: a.id }, data: { status: 'SUBMITTED', startedAt: a.startedAt ?? new Date() } });
      if (task) await tx.task.update({ where: { id: task.id }, data: { status: 'IN_REVIEW' } });
      return s;
    });
    await this.audit.log(actor, 'submission.create', 'submission', submission.publicId, { assignment: publicId, version: submission.version });
    const reviewers = a.assignedById ? [a.assignedById] : await this.notifications.staffWith(actor.orgId, ['assignment.manage']);
    await this.notifications.notify({ userIds: reviewers, type: 'submission.reviewed', title: `Work submitted: ${a.title} (v${submission.version})`, link: `/admin/assignments/${publicId}` });
    return this.getAssignment(actor, publicId);
  }

  async reviewSubmission(actor: Actor, submissionId: string, decision: 'approve' | 'revise', text?: string) {
    const s = await this.prisma.taskSubmission.findFirst({ where: { publicId: submissionId, assignment: { organizationId: actor.orgId } }, include: { assignment: { include: { freelancer: true } } } });
    if (!s) throw NotFound('Submission');
    if (s.status !== 'SUBMITTED') throw Unprocessable('This submission was already reviewed');
    await this.prisma.$transaction(async (tx) => {
      if (decision === 'approve') {
        await tx.taskSubmission.update({ where: { id: s.id }, data: { status: 'APPROVED', reviewedById: actor.userId, reviewedAt: new Date(), reviewNote: text } });
        await tx.freelancerAssignment.update({ where: { id: s.assignmentId }, data: { status: 'COMPLETED', completedAt: new Date() } });
        if (s.taskId) await tx.task.update({ where: { id: s.taskId }, data: { status: 'DONE', completedAt: new Date() } });
        await tx.freelancerContract.updateMany({ where: { assignmentId: s.assignmentId, status: 'ACCEPTED' }, data: { status: 'COMPLETED' } });
      } else {
        await tx.taskSubmission.update({ where: { id: s.id }, data: { status: 'REVISION_REQUESTED', reviewedById: actor.userId, reviewedAt: new Date(), reviewNote: text } });
        await tx.taskRevision.create({ data: { submissionId: s.id, requestedById: actor.userId, reason: text ?? '' } });
        await tx.freelancerAssignment.update({ where: { id: s.assignmentId }, data: { status: 'REVISION_REQUESTED' } });
        if (s.taskId) await tx.task.update({ where: { id: s.taskId }, data: { status: 'REVISION_REQUESTED' } });
      }
    });
    if (s.assignment.projectId) {
      // keep project progress accurate when tasks change
      const [total, done] = await Promise.all([
        this.prisma.task.count({ where: { projectId: s.assignment.projectId, status: { not: 'CANCELLED' } } }),
        this.prisma.task.count({ where: { projectId: s.assignment.projectId, status: 'DONE' } }),
      ]);
      await this.prisma.project.update({ where: { id: s.assignment.projectId }, data: { progress: total ? Math.round((done / total) * 100) : 0 } });
    }
    await this.audit.log(actor, `submission.${decision}`, 'submission', submissionId, { note: text });
    await this.notifications.notify({
      userIds: [s.assignment.freelancer.userId],
      type: 'submission.reviewed',
      title: decision === 'approve' ? `Submission approved: ${s.assignment.title}` : `Revision requested: ${s.assignment.title}`,
      body: text,
      link: `/freelancer/assignments/${s.assignment.publicId}`,
    });
    return this.getAssignment(actor, s.assignment.publicId);
  }

  // ---- Contracts ------------------------------------------------------------------------
  async createContract(actor: Actor, assignmentId: string, dto: z.infer<typeof contractSchema>) {
    const a = await this.prisma.freelancerAssignment.findFirst({ where: { publicId: assignmentId, organizationId: actor.orgId }, include: { contract: true, freelancer: true } });
    if (!a) throw NotFound('Assignment');
    if (a.contract && ['ACCEPTED', 'COMPLETED'].includes(a.contract.status)) throw Conflict('An accepted contract already exists');
    const data = { terms: dto.terms, startDate: dto.startDate, endDate: dto.endDate, amount: a.agreedAmount, currencyCode: a.currencyCode, status: 'SENT' as const, sentAt: new Date(), respondedAt: null, responseIp: null };
    if (a.contract) await this.prisma.freelancerContract.update({ where: { id: a.contract.id }, data });
    else await this.prisma.freelancerContract.create({ data: { ...data, assignmentId: a.id, freelancerId: a.freelancerId, createdById: actor.userId } });
    await this.audit.log(actor, 'contract.sent', 'assignment', assignmentId);
    await this.notifications.notify({ userIds: [a.freelancer.userId], type: 'assignment.created', title: `Contract ready for review: ${a.title}`, link: `/freelancer/assignments/${assignmentId}` });
    return this.getAssignment(actor, assignmentId);
  }

  async respondContract(actor: Actor, assignmentId: string, accept: boolean, ip?: string) {
    const a = await this.prisma.freelancerAssignment.findFirst({ where: { publicId: assignmentId, freelancerId: actor.freelancerId ?? -1 }, include: { contract: true } });
    if (!a?.contract) throw NotFound('Contract');
    if (a.contract.status !== 'SENT') throw Unprocessable('This contract is not awaiting a response');
    await this.prisma.freelancerContract.update({ where: { id: a.contract.id }, data: { status: accept ? 'ACCEPTED' : 'DECLINED', respondedAt: new Date(), responseIp: ip?.slice(0, 45) } });
    await this.audit.log(actor, accept ? 'contract.accepted' : 'contract.declined', 'assignment', assignmentId);
    if (a.assignedById) await this.notifications.notify({ userIds: [a.assignedById], type: 'assignment.created', title: `Contract ${accept ? 'accepted' : 'declined'}: ${a.title}`, link: `/admin/assignments/${assignmentId}` });
    return this.getAssignment(actor, assignmentId);
  }
}

@ApiTags('Admin · Jobs')
@Controller({ path: 'admin/jobs', version: '1' })
export class JobsAdminController {
  constructor(private readonly svc: JobsService) {}
  @Get() @Perms('job.read') list(@CurrentActor() a: Actor, @ZQuery(jobList) q: z.infer<typeof jobList>) { return this.svc.listJobs(a, q); }
  @Get(':id') @Perms('job.read') get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.getJob(a, id); }
  @Post() @Perms('job.manage') @ApiZodBody(jobSchema) create(@CurrentActor() a: Actor, @ZBody(jobSchema) d: z.infer<typeof jobSchema>) { return this.svc.createJob(a, d); }
  @Patch(':id') @Perms('job.manage') @ApiZodBody(jobSchema.partial()) update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(jobSchema.partial()) d: Partial<z.infer<typeof jobSchema>>) { return this.svc.updateJob(a, id, d); }
  @Delete(':id') @Perms('job.manage') remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.removeJob(a, id); }
}

@ApiTags('Admin · Jobs')
@Controller({ path: 'admin/applications', version: '1' })
export class ApplicationsAdminController {
  constructor(private readonly svc: JobsService) {}
  @Get() @Perms('application.read') list(@CurrentActor() a: Actor, @ZQuery(appList) q: z.infer<typeof appList>) { return this.svc.listApplications(a, q); }
  @Get(':id') @Perms('application.read') get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.getApplication(a, id); }
  @Patch(':id/status') @Perms('application.manage') @ApiZodBody(appStatusSchema) status(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(appStatusSchema) d: z.infer<typeof appStatusSchema>) { return this.svc.setApplicationStatus(a, id, d); }
  @Post(':id/select') @Perms('application.manage') @ApiZodBody(selectSchema) select(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(selectSchema) d: z.infer<typeof selectSchema>) { return this.svc.selectApplicant(a, id, d); }
}

@ApiTags('Assignments')
@Controller({ path: 'assignments', version: '1' })
export class AssignmentsController {
  constructor(private readonly svc: JobsService) {}
  @Get() @Perms('assignment.read', 'assignment.own') list(@CurrentActor() a: Actor, @ZQuery(assignmentList) q: z.infer<typeof assignmentList>) { return this.svc.listAssignments(a, q); }
  @Get(':id') @Perms('assignment.read', 'assignment.own') get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.getAssignment(a, id); }
  @Post() @Perms('assignment.manage') @ApiZodBody(directAssignSchema) create(@CurrentActor() a: Actor, @ZBody(directAssignSchema) d: z.infer<typeof directAssignSchema>) { return this.svc.directAssign(a, d); }
  @Patch(':id') @Perms('assignment.manage') @ApiZodBody(assignmentUpdate) update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(assignmentUpdate) d: z.infer<typeof assignmentUpdate>) { return this.svc.updateAssignment(a, id, d); }
  @Post(':id/contract') @Perms('assignment.manage') @ApiZodBody(contractSchema) contract(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(contractSchema) d: z.infer<typeof contractSchema>) { return this.svc.createContract(a, id, d); }
  @Post(':id/start') @Perms('assignment.own') start(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.start(a, id); }
  @Post(':id/submissions') @Perms('assignment.own') @ApiZodBody(submissionSchema) submit(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(submissionSchema) d: SubmissionInput) { return this.svc.submit(a, id, d); }
  @Post(':id/contract/accept') @Perms('assignment.own') accept(@CurrentActor() a: Actor, @Param('id') id: string, @Req() req: AuthedRequest) { return this.svc.respondContract(a, id, true, req.ip); }
  @Post(':id/contract/decline') @Perms('assignment.own') decline(@CurrentActor() a: Actor, @Param('id') id: string, @Req() req: AuthedRequest) { return this.svc.respondContract(a, id, false, req.ip); }
}

@ApiTags('Assignments')
@Controller({ path: 'submissions', version: '1' })
export class SubmissionsController {
  constructor(private readonly svc: JobsService) {}
  @Post(':id/approve') @Perms('assignment.manage') @ApiZodBody(reviewSchema) approve(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(reviewSchema) d: { note?: string }) { return this.svc.reviewSubmission(a, id, 'approve', d.note); }
  @Post(':id/request-revision') @Perms('assignment.manage') @ApiZodBody(revisionSchema) revise(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(revisionSchema) d: { reason: string }) { return this.svc.reviewSubmission(a, id, 'revise', d.reason); }
}

@ApiTags('Freelancer portal')
@Controller({ path: 'portal/freelancer', version: '1' })
export class FreelancerJobsController {
  constructor(private readonly svc: JobsService) {}
  @Get('jobs') @Perms('freelancer.portal') jobs(@CurrentActor() a: Actor, @ZQuery(jobList) q: z.infer<typeof jobList>) { return this.svc.openJobs(a, q); }
  @Post('jobs/:id/apply') @Perms('job.apply') @ApiZodBody(jobApplicationSchema) apply(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(jobApplicationSchema) d: JobApplicationInput) { return this.svc.apply(a, id, d); }
  @Get('applications') @Perms('freelancer.portal') apps(@CurrentActor() a: Actor, @ZQuery(appList) q: z.infer<typeof appList>) { return this.svc.myApplications(a, q); }
  @Post('applications/:id/withdraw') @Perms('freelancer.portal') withdraw(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.withdraw(a, id); }
}

@Module({
  controllers: [JobsAdminController, ApplicationsAdminController, AssignmentsController, SubmissionsController, FreelancerJobsController],
  providers: [JobsService],
})
export class JobsModule {}
