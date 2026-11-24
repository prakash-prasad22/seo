import { Controller, Delete, Get, Injectable, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { MILESTONE_STATUSES, PRIORITIES, PROJECT_STATUSES, TASK_STATUSES } from '@tsr/shared';
import { randomBytes } from 'crypto';
import { AuditService, diff } from '../../common/audit.service';
import { Actor, can, CurrentActor, Perms } from '../../common/auth/actor';
import { projectScope } from '../../common/auth/scope';
import { BadRequest, Forbidden, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from '../notifications/notifications.service';

const opt = (max: number) => z.string().trim().max(max).nullable().optional();
const date = z.coerce.date().nullable().optional();
const projectSchema = z.object({
  clientId: z.string().uuid(),
  clientServiceId: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(3).max(200),
  description: opt(10000),
  status: z.enum(PROJECT_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  startDate: date,
  dueDate: date,
  managerId: z.string().uuid().nullable().optional(),
  budget: z.coerce.number().min(0).max(1e12).nullable().optional(),
  currencyCode: z.string().length(3).nullable().optional(),
});
const projectUpdate = projectSchema.omit({ clientId: true }).partial();
const memberSchema = z.object({ userId: z.string().uuid(), role: z.enum(['MANAGER', 'MEMBER', 'FREELANCER', 'VIEWER']).default('MEMBER') });
const milestoneSchema = z.object({ title: z.string().trim().min(2).max(200), description: opt(5000), dueDate: date, status: z.enum(MILESTONE_STATUSES).optional(), sortOrder: z.coerce.number().int().min(0).optional() });
const taskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: opt(10000),
  milestoneId: z.string().uuid().nullable().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: date,
  isClientVisible: z.boolean().optional(),
  assigneeIds: z.array(z.string().uuid()).max(10).optional(),
  sortOrder: z.coerce.number().int().min(0).optional(),
});
const commentSchema = z.object({ content: z.string().trim().min(1).max(5000), taskId: z.string().uuid().optional(), parentId: z.string().uuid().optional(), isInternal: z.boolean().optional() });
const reviewSchema = z.object({ decision: z.enum(['approve', 'changes']), note: z.string().trim().max(5000).optional() });
const listSchema = listQuery({ status: z.enum(PROJECT_STATUSES).optional(), clientId: z.string().uuid().optional() });

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async findVisible(actor: Actor, publicId: string) {
    const p = await this.prisma.project.findFirst({ where: { publicId, ...projectScope(actor) } });
    if (!p) throw NotFound('Project');
    return p;
  }

  private requireManage(actor: Actor) {
    if (!can(actor, 'project.manage')) throw Forbidden();
  }

  private async staffId(actor: Actor, publicId: string | null | undefined) {
    if (publicId === undefined) return undefined;
    if (publicId === null) return null;
    const u = await this.prisma.user.findFirst({ where: { publicId, organizationId: actor.orgId, userType: 'STAFF', status: 'ACTIVE' } });
    if (!u) throw BadRequest('Manager must be an active staff user');
    return u.id;
  }

  /** Recompute progress from tasks (excluding cancelled). */
  async recalcProgress(projectId: number) {
    const [total, done] = await Promise.all([
      this.prisma.task.count({ where: { projectId, status: { not: 'CANCELLED' } } }),
      this.prisma.task.count({ where: { projectId, status: 'DONE' } }),
    ]);
    const progress = total ? Math.round((done / total) * 100) : 0;
    await this.prisma.project.update({ where: { id: projectId }, data: { progress } });
    return progress;
  }

  private async clientUserIds(clientId: number) {
    const contacts = await this.prisma.clientContact.findMany({ where: { clientId, userId: { not: null } }, select: { userId: true } });
    return contacts.map((c) => c.userId!) as number[];
  }

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const client = q.clientId ? await this.prisma.client.findFirst({ where: { publicId: q.clientId, organizationId: actor.orgId }, select: { id: true } }) : null;
    const where: Prisma.ProjectWhereInput = {
      AND: [
        projectScope(actor),
        q.status ? { status: q.status } : {},
        client ? { clientId: client.id } : {},
        q.search ? { OR: [{ name: { contains: q.search } }, { code: { contains: q.search } }] } : {},
      ],
    };
    const sort = ['updatedAt', 'createdAt', 'dueDate', 'name', 'progress'].includes(q.sort ?? '') ? q.sort! : 'updatedAt';
    const [data, total] = await Promise.all([
      this.prisma.project.findMany({
        where, orderBy: { [sort]: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, code: true, name: true, status: true, priority: true, progress: true, startDate: true, dueDate: true, updatedAt: true,
          client: { select: { publicId: true, companyName: true } }, manager: { select: { publicId: true, fullName: true } },
        },
      }),
      this.prisma.project.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async get(actor: Actor, publicId: string) {
    const p = await this.findVisible(actor, publicId);
    const isClient = actor.userType === 'CLIENT';
    const isFreelancer = actor.userType === 'FREELANCER';
    const taskWhere: Prisma.TaskWhereInput = isClient ? { isClientVisible: true } : isFreelancer ? { assignments: { some: { userId: actor.userId } } } : {};
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: p.id },
      include: {
        client: { select: { publicId: true, companyName: true } },
        clientService: { select: { publicId: true, service: { select: { name: true } } } },
        manager: { select: { publicId: true, fullName: true, email: true, avatarUrl: true } },
        members: isClient ? false : { include: { user: { select: { publicId: true, fullName: true, userType: true } } } },
        milestones: { orderBy: { sortOrder: 'asc' } },
        tasks: {
          where: taskWhere,
          orderBy: [{ status: 'asc' }, { sortOrder: 'asc' }],
          include: { milestone: { select: { publicId: true, title: true } }, assignments: { include: { user: { select: { publicId: true, fullName: true } } } } },
        },
      },
    });
    const { budget, ...rest } = project;
    return { ...rest, budget: isClient || isFreelancer ? undefined : budget, canManage: can(actor, 'project.manage') };
  }

  async create(actor: Actor, dto: z.infer<typeof projectSchema>) {
    this.requireManage(actor);
    const client = await this.prisma.client.findFirst({ where: { publicId: dto.clientId, organizationId: actor.orgId, deletedAt: null } });
    if (!client) throw BadRequest('Unknown client');
    const cs = dto.clientServiceId ? await this.prisma.clientService.findFirst({ where: { publicId: dto.clientServiceId, clientId: client.id } }) : null;
    if (dto.clientServiceId && !cs) throw BadRequest('Client service does not belong to this client');
    const managerId = (await this.staffId(actor, dto.managerId)) ?? actor.userId;
    const code = `TSR-${new Date().getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    const { clientId: _c, clientServiceId: _cs, managerId: _m, ...rest } = dto;
    const project = await this.prisma.project.create({
      data: {
        ...rest, organizationId: actor.orgId, clientId: client.id, clientServiceId: cs?.id, managerId, code, currencyCode: dto.currencyCode ?? client.currencyCode,
        members: { create: { userId: managerId, role: 'MANAGER' } },
      },
    });
    await this.audit.log(actor, 'project.create', 'project', project.publicId, { code });
    await this.notifications.notify({ userIds: await this.clientUserIds(client.id), type: 'project.updated', title: `New project started: ${project.name}`, link: `/client/projects/${project.publicId}` });
    return this.get(actor, project.publicId);
  }

  async update(actor: Actor, publicId: string, dto: z.infer<typeof projectUpdate>) {
    this.requireManage(actor);
    const p = await this.findVisible(actor, publicId);
    const { managerId, clientServiceId, ...rest } = dto;
    const data: Prisma.ProjectUncheckedUpdateInput = { ...rest };
    if (managerId !== undefined) data.managerId = await this.staffId(actor, managerId);
    if (clientServiceId !== undefined) {
      if (clientServiceId === null) data.clientServiceId = null;
      else {
        const cs = await this.prisma.clientService.findFirst({ where: { publicId: clientServiceId, clientId: p.clientId } });
        if (!cs) throw BadRequest('Client service does not belong to this client');
        data.clientServiceId = cs.id;
      }
    }
    if (dto.status === 'COMPLETED' && p.status !== 'COMPLETED') data.completedAt = new Date();
    const updated = await this.prisma.project.update({ where: { id: p.id }, data });
    await this.audit.log(actor, 'project.update', 'project', publicId, diff(p as never, updated as never));
    if (dto.status && dto.status !== p.status) {
      const title = dto.status === 'CLIENT_REVIEW' ? `Ready for your review: ${p.name}` : `Project ${p.name} is now ${dto.status.replace(/_/g, ' ').toLowerCase()}`;
      await this.notifications.notify({ userIds: await this.clientUserIds(p.clientId), type: 'project.updated', title, link: `/client/projects/${p.publicId}` });
    }
    return this.get(actor, publicId);
  }

  async remove(actor: Actor, publicId: string) {
    this.requireManage(actor);
    const p = await this.findVisible(actor, publicId);
    await this.prisma.project.update({ where: { id: p.id }, data: { deletedAt: new Date(), status: 'CANCELLED' } });
    await this.audit.log(actor, 'project.delete', 'project', publicId);
    return { ok: true };
  }

  /** Client review step: approve → COMPLETED, request changes → IN_PROGRESS. */
  async clientReview(actor: Actor, publicId: string, dto: z.infer<typeof reviewSchema>) {
    if (actor.userType !== 'CLIENT') throw Forbidden('Only the client can review a project');
    const p = await this.findVisible(actor, publicId);
    if (p.status !== 'CLIENT_REVIEW') throw Unprocessable('This project is not awaiting your review');
    const status = dto.decision === 'approve' ? 'COMPLETED' : 'IN_PROGRESS';
    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({ where: { id: p.id }, data: { status, ...(status === 'COMPLETED' ? { completedAt: new Date(), progress: 100 } : {}) } });
      await tx.projectComment.create({
        data: { projectId: p.id, authorId: actor.userId, content: dto.decision === 'approve' ? `✅ Client approved the project.${dto.note ? `\n\n${dto.note}` : ''}` : `🔁 Client requested changes:\n\n${dto.note ?? '(no details)'}` },
      });
    });
    await this.audit.log(actor, `project.client_${dto.decision}`, 'project', publicId);
    await this.notifications.notify({ userIds: [p.managerId].filter(Boolean) as number[], type: 'project.updated', title: `Client ${dto.decision === 'approve' ? 'approved' : 'requested changes on'} ${p.name}`, link: `/admin/projects/${p.publicId}` });
    return this.get(actor, publicId);
  }

  // ---- Members ----
  async addMember(actor: Actor, publicId: string, dto: z.infer<typeof memberSchema>) {
    this.requireManage(actor);
    const p = await this.findVisible(actor, publicId);
    const user = await this.prisma.user.findFirst({ where: { publicId: dto.userId, organizationId: actor.orgId, userType: { in: ['STAFF', 'FREELANCER'] }, status: 'ACTIVE' } });
    if (!user) throw BadRequest('Only active staff or freelancers can be added');
    await this.prisma.projectMember.upsert({ where: { projectId_userId: { projectId: p.id, userId: user.id } }, update: { role: dto.role }, create: { projectId: p.id, userId: user.id, role: dto.role } });
    await this.audit.log(actor, 'project.member_added', 'project', publicId, { user: dto.userId });
    await this.notifications.notify({ userIds: [user.id], type: 'project.updated', title: `You were added to project ${p.name}`, link: user.userType === 'FREELANCER' ? `/freelancer/assignments` : `/admin/projects/${p.publicId}` });
    return this.get(actor, publicId);
  }

  async removeMember(actor: Actor, publicId: string, userPublicId: string) {
    this.requireManage(actor);
    const p = await this.findVisible(actor, publicId);
    const user = await this.prisma.user.findUnique({ where: { publicId: userPublicId } });
    if (!user) throw NotFound('User');
    await this.prisma.projectMember.deleteMany({ where: { projectId: p.id, userId: user.id } });
    await this.audit.log(actor, 'project.member_removed', 'project', publicId, { user: userPublicId });
    return this.get(actor, publicId);
  }

  // ---- Milestones ----
  async addMilestone(actor: Actor, publicId: string, dto: z.infer<typeof milestoneSchema>) {
    this.requireManage(actor);
    const p = await this.findVisible(actor, publicId);
    await this.prisma.milestone.create({ data: { ...dto, projectId: p.id } });
    return this.get(actor, publicId);
  }

  async updateMilestone(actor: Actor, id: string, dto: Partial<z.infer<typeof milestoneSchema>>) {
    this.requireManage(actor);
    const m = await this.prisma.milestone.findFirst({ where: { publicId: id, project: projectScope(actor) }, include: { project: true } });
    if (!m) throw NotFound('Milestone');
    await this.prisma.milestone.update({ where: { id: m.id }, data: { ...dto, ...(dto.status === 'COMPLETED' && m.status !== 'COMPLETED' ? { completedAt: new Date() } : {}) } });
    if (dto.status === 'COMPLETED' && m.status !== 'COMPLETED') {
      await this.notifications.notify({ userIds: await this.clientUserIds(m.project.clientId), type: 'project.updated', title: `Milestone completed: ${m.title}`, link: `/client/projects/${m.project.publicId}` });
    }
    return this.get(actor, m.project.publicId);
  }

  async removeMilestone(actor: Actor, id: string) {
    this.requireManage(actor);
    const m = await this.prisma.milestone.findFirst({ where: { publicId: id, project: projectScope(actor) }, include: { project: true } });
    if (!m) throw NotFound('Milestone');
    await this.prisma.milestone.delete({ where: { id: m.id } });
    return this.get(actor, m.project.publicId);
  }

  // ---- Tasks ----
  private async assigneeIds(actor: Actor, projectId: number, ids?: string[]) {
    if (!ids) return undefined;
    const users = await this.prisma.user.findMany({ where: { publicId: { in: ids }, organizationId: actor.orgId, userType: { in: ['STAFF', 'FREELANCER'] } }, select: { id: true } });
    if (users.length !== ids.length) throw BadRequest('Invalid assignee');
    return users.map((u) => u.id);
  }

  async addTask(actor: Actor, publicId: string, dto: z.infer<typeof taskSchema>) {
    this.requireManage(actor);
    const p = await this.findVisible(actor, publicId);
    const { assigneeIds, milestoneId, ...rest } = dto;
    const milestone = milestoneId ? await this.prisma.milestone.findFirst({ where: { publicId: milestoneId, projectId: p.id } }) : null;
    const users = (await this.assigneeIds(actor, p.id, assigneeIds)) ?? [];
    const task = await this.prisma.task.create({
      data: { ...rest, projectId: p.id, milestoneId: milestone?.id, createdById: actor.userId, assignments: { create: users.map((userId) => ({ userId, assignedById: actor.userId })) } },
    });
    await this.recalcProgress(p.id);
    if (users.length) await this.notifications.notify({ userIds: users, type: 'task.assigned', title: `New task: ${task.title}`, body: p.name, link: `/admin/projects/${p.publicId}` });
    return this.get(actor, publicId);
  }

  async updateTask(actor: Actor, id: string, dto: Partial<z.infer<typeof taskSchema>>) {
    const task = await this.prisma.task.findFirst({ where: { publicId: id, project: projectScope(actor) }, include: { project: true, assignments: true } });
    if (!task) throw NotFound('Task');
    const isAssignee = task.assignments.some((a) => a.userId === actor.userId);
    if (!can(actor, 'project.manage')) {
      // Assignees (e.g. freelancers) may only move their task through work states
      const allowedKeys = ['status'];
      if (!isAssignee || Object.keys(dto).some((k) => !allowedKeys.includes(k)) || (dto.status && !['IN_PROGRESS', 'IN_REVIEW'].includes(dto.status))) throw Forbidden();
    }
    const { assigneeIds, milestoneId, ...rest } = dto;
    const data: Prisma.TaskUncheckedUpdateInput = { ...rest };
    if (milestoneId !== undefined) {
      data.milestoneId = milestoneId ? (await this.prisma.milestone.findFirst({ where: { publicId: milestoneId, projectId: task.projectId } }))?.id ?? null : null;
    }
    if (dto.status === 'DONE' && task.status !== 'DONE') data.completedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.task.update({ where: { id: task.id }, data });
      const users = await this.assigneeIds(actor, task.projectId, assigneeIds);
      if (users) {
        await tx.taskAssignment.deleteMany({ where: { taskId: task.id, userId: { notIn: users } } });
        for (const userId of users) {
          await tx.taskAssignment.upsert({ where: { taskId_userId: { taskId: task.id, userId } }, update: {}, create: { taskId: task.id, userId, assignedById: actor.userId } });
        }
        const newcomers = users.filter((u) => !task.assignments.some((a) => a.userId === u));
        if (newcomers.length) await this.notifications.notify({ userIds: newcomers, type: 'task.assigned', title: `Task assigned: ${task.title}`, link: `/admin/projects/${task.project.publicId}` });
      }
    });
    await this.recalcProgress(task.projectId);
    await this.audit.log(actor, 'task.update', 'task', id, dto);
    return this.get(actor, task.project.publicId);
  }

  async removeTask(actor: Actor, id: string) {
    this.requireManage(actor);
    const task = await this.prisma.task.findFirst({ where: { publicId: id, project: projectScope(actor) }, include: { project: true } });
    if (!task) throw NotFound('Task');
    await this.prisma.task.delete({ where: { id: task.id } });
    await this.recalcProgress(task.projectId);
    await this.audit.log(actor, 'task.delete', 'task', id);
    return this.get(actor, task.project.publicId);
  }

  // ---- Comments / project messages ----
  async comments(actor: Actor, publicId: string) {
    const p = await this.findVisible(actor, publicId);
    const internalAllowed = actor.userType === 'STAFF';
    return this.prisma.projectComment.findMany({
      where: { projectId: p.id, deletedAt: null, ...(internalAllowed ? {} : { isInternal: false }) },
      orderBy: { createdAt: 'asc' },
      take: 500,
      select: {
        publicId: true, content: true, isInternal: true, createdAt: true,
        author: { select: { publicId: true, fullName: true, userType: true, avatarUrl: true } },
        task: { select: { publicId: true, title: true } },
      },
    });
  }

  async addComment(actor: Actor, publicId: string, dto: z.infer<typeof commentSchema>) {
    const p = await this.findVisible(actor, publicId);
    if (dto.isInternal && actor.userType !== 'STAFF') throw Forbidden('Only staff can post internal notes');
    const task = dto.taskId ? await this.prisma.task.findFirst({ where: { publicId: dto.taskId, projectId: p.id } }) : null;
    const parent = dto.parentId ? await this.prisma.projectComment.findFirst({ where: { publicId: dto.parentId, projectId: p.id } }) : null;
    const c = await this.prisma.projectComment.create({ data: { projectId: p.id, authorId: actor.userId, content: dto.content, isInternal: !!dto.isInternal, taskId: task?.id, parentId: parent?.id } });
    if (!dto.isInternal) {
      const recipients = actor.userType === 'CLIENT' ? [p.managerId].filter(Boolean) as number[] : await this.clientUserIds(p.clientId);
      await this.notifications.notify({
        userIds: recipients.filter((id) => id !== actor.userId),
        type: 'project.updated',
        title: `New message on ${p.name}`,
        body: dto.content.slice(0, 200),
        link: actor.userType === 'CLIENT' ? `/admin/projects/${p.publicId}` : `/client/projects/${p.publicId}`,
      });
    }
    return { id: c.publicId };
  }
}

@ApiTags('Projects')
@Controller({ path: 'projects', version: '1' })
export class ProjectsController {
  constructor(private readonly svc: ProjectsService) {}

  @Get() @Perms('project.read', 'project.read.own', 'assignment.own')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('project.read', 'project.read.own', 'assignment.own')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Post() @Perms('project.manage') @ApiZodBody(projectSchema)
  create(@CurrentActor() a: Actor, @ZBody(projectSchema) dto: z.infer<typeof projectSchema>) { return this.svc.create(a, dto); }

  @Patch(':id') @Perms('project.manage') @ApiZodBody(projectUpdate)
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(projectUpdate) dto: z.infer<typeof projectUpdate>) { return this.svc.update(a, id, dto); }

  @Delete(':id') @Perms('project.manage')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.remove(a, id); }

  @Post(':id/client-review') @Perms('project.read.own') @ApiZodBody(reviewSchema)
  review(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(reviewSchema) dto: z.infer<typeof reviewSchema>) { return this.svc.clientReview(a, id, dto); }

  @Post(':id/members') @Perms('project.manage') @ApiZodBody(memberSchema)
  addMember(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(memberSchema) dto: z.infer<typeof memberSchema>) { return this.svc.addMember(a, id, dto); }

  @Delete(':id/members/:userId') @Perms('project.manage')
  removeMember(@CurrentActor() a: Actor, @Param('id') id: string, @Param('userId') userId: string) { return this.svc.removeMember(a, id, userId); }

  @Post(':id/milestones') @Perms('project.manage') @ApiZodBody(milestoneSchema)
  addMilestone(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(milestoneSchema) dto: z.infer<typeof milestoneSchema>) { return this.svc.addMilestone(a, id, dto); }

  @Post(':id/tasks') @Perms('project.manage') @ApiZodBody(taskSchema)
  addTask(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(taskSchema) dto: z.infer<typeof taskSchema>) { return this.svc.addTask(a, id, dto); }

  @Get(':id/comments') @Perms('project.read', 'project.read.own', 'assignment.own')
  comments(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.comments(a, id); }

  @Post(':id/comments') @Perms('project.read', 'project.read.own', 'assignment.own') @ApiZodBody(commentSchema)
  addComment(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(commentSchema) dto: z.infer<typeof commentSchema>) { return this.svc.addComment(a, id, dto); }
}

@ApiTags('Projects')
@Controller({ path: 'milestones', version: '1' })
export class MilestonesController {
  constructor(private readonly svc: ProjectsService) {}
  @Patch(':id') @Perms('project.manage') @ApiZodBody(milestoneSchema.partial())
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(milestoneSchema.partial()) dto: Partial<z.infer<typeof milestoneSchema>>) { return this.svc.updateMilestone(a, id, dto); }
  @Delete(':id') @Perms('project.manage')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.removeMilestone(a, id); }
}

@ApiTags('Projects')
@Controller({ path: 'tasks', version: '1' })
export class TasksController {
  constructor(private readonly svc: ProjectsService) {}
  @Patch(':id') @Perms('project.manage', 'assignment.own') @ApiZodBody(taskSchema.partial())
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(taskSchema.partial()) dto: Partial<z.infer<typeof taskSchema>>) { return this.svc.updateTask(a, id, dto); }
  @Delete(':id') @Perms('project.manage')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.removeTask(a, id); }
}

@Module({ controllers: [ProjectsController, MilestonesController, TasksController], providers: [ProjectsService], exports: [ProjectsService] })
export class ProjectsModule {}
