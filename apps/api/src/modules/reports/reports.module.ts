import { Controller, Delete, Get, Injectable, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { REPORT_TYPES } from '@tsr/shared';
import { AuditService } from '../../common/audit.service';
import { Actor, can, CurrentActor, Perms } from '../../common/auth/actor';
import { projectScope, reportScope } from '../../common/auth/scope';
import { BadRequest, Forbidden, NotFound } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { NotificationsService } from '../notifications/notifications.service';
import { FilesService } from '../storage/files.service';

const metric = z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().max(40), change: z.string().trim().max(20).optional(), note: z.string().max(300).optional() });
const reportSchema = z.object({
  projectId: z.string().uuid(),
  type: z.enum(REPORT_TYPES),
  title: z.string().trim().min(3).max(200),
  summary: z.string().max(20000).nullable().optional(),
  periodStart: z.coerce.date().nullable().optional(),
  periodEnd: z.coerce.date().nullable().optional(),
  data: z.object({
    metrics: z.array(metric).max(30).default([]),
    keywords: z.array(z.object({ keyword: z.string().max(200), position: z.coerce.number().nullable().optional(), previous: z.coerce.number().nullable().optional(), volume: z.coerce.number().nullable().optional(), url: z.string().max(500).optional() })).max(500).optional(),
    issues: z.array(z.object({ severity: z.enum(['critical', 'warning', 'notice']), title: z.string().max(200), detail: z.string().max(2000).optional(), status: z.enum(['open', 'fixed']).optional() })).max(500).optional(),
  }).optional(),
  fileIds: z.array(z.string().uuid()).max(20).optional(),
});
const listSchema = listQuery({ type: z.enum(REPORT_TYPES).optional(), projectId: z.string().uuid().optional() });

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly files: FilesService,
    private readonly notifications: NotificationsService,
  ) {}

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const project = q.projectId ? await this.prisma.project.findFirst({ where: { publicId: q.projectId, ...projectScope(actor) }, select: { id: true } }) : null;
    if (q.projectId && !project) throw NotFound('Project');
    const where: Prisma.ReportWhereInput = { AND: [reportScope(actor), q.type ? { type: q.type } : {}, project ? { projectId: project.id } : {}, q.search ? { title: { contains: q.search } } : {}] };
    const [data, total] = await Promise.all([
      this.prisma.report.findMany({
        where, orderBy: { createdAt: q.order }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: { publicId: true, title: true, type: true, status: true, periodStart: true, periodEnd: true, publishedAt: true, createdAt: true, project: { select: { publicId: true, name: true } }, client: { select: { companyName: true } } },
      }),
      this.prisma.report.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async get(actor: Actor, publicId: string) {
    const r = await this.prisma.report.findFirst({
      where: { publicId, ...reportScope(actor) },
      include: { project: { select: { publicId: true, name: true } }, client: { select: { publicId: true, companyName: true } }, files: { include: { file: true } } },
    });
    if (!r) throw NotFound('Report');
    return { ...r, files: r.files.map((f) => this.files.present(f.file)) };
  }

  async create(actor: Actor, dto: z.infer<typeof reportSchema>) {
    const project = await this.prisma.project.findFirst({ where: { publicId: dto.projectId, organizationId: actor.orgId, deletedAt: null } });
    if (!project) throw BadRequest('Unknown project');
    const fileIds = await this.files.ownedFileIds(actor, dto.fileIds ?? []);
    const { projectId: _p, fileIds: _f, ...rest } = dto;
    const r = await this.prisma.report.create({
      data: { ...rest, data: rest.data as never, projectId: project.id, clientId: project.clientId, createdById: actor.userId, files: { create: fileIds.map((fileId) => ({ fileId })) } },
    });
    // Report files belong to the client for access control
    if (fileIds.length) await this.prisma.storedFile.updateMany({ where: { id: { in: fileIds } }, data: { clientId: project.clientId, projectId: project.id } });
    await this.audit.log(actor, 'report.create', 'report', r.publicId);
    return this.get(actor, r.publicId);
  }

  async update(actor: Actor, publicId: string, dto: Partial<z.infer<typeof reportSchema>>) {
    const r = await this.prisma.report.findFirst({ where: { publicId, project: { organizationId: actor.orgId } } });
    if (!r) throw NotFound('Report');
    const { projectId: _p, fileIds, ...rest } = dto;
    const ids = fileIds ? await this.files.ownedFileIds(actor, fileIds) : undefined;
    await this.prisma.report.update({
      where: { id: r.id },
      data: { ...rest, data: rest.data as never, ...(ids ? { files: { deleteMany: {}, create: ids.map((fileId) => ({ fileId })) } } : {}) },
    });
    if (ids?.length) await this.prisma.storedFile.updateMany({ where: { id: { in: ids } }, data: { clientId: r.clientId, projectId: r.projectId } });
    await this.audit.log(actor, 'report.update', 'report', publicId);
    return this.get(actor, publicId);
  }

  async publish(actor: Actor, publicId: string, publish: boolean) {
    if (!can(actor, 'report.manage')) throw Forbidden();
    const r = await this.prisma.report.findFirst({ where: { publicId, project: { organizationId: actor.orgId } }, include: { project: true } });
    if (!r) throw NotFound('Report');
    await this.prisma.report.update({ where: { id: r.id }, data: publish ? { status: 'PUBLISHED', publishedAt: r.publishedAt ?? new Date() } : { status: 'DRAFT' } });
    await this.audit.log(actor, publish ? 'report.publish' : 'report.unpublish', 'report', publicId);
    if (publish) {
      const contacts = await this.prisma.clientContact.findMany({ where: { clientId: r.clientId, userId: { not: null } }, select: { userId: true } });
      await this.notifications.notify({ userIds: contacts.map((c) => c.userId!), type: 'report.published', title: `New report: ${r.title}`, body: r.project.name, link: `/client/reports/${r.publicId}` });
    }
    return this.get(actor, publicId);
  }

  async remove(actor: Actor, publicId: string) {
    const r = await this.prisma.report.findFirst({ where: { publicId, project: { organizationId: actor.orgId } } });
    if (!r) throw NotFound('Report');
    await this.prisma.report.delete({ where: { id: r.id } });
    await this.audit.log(actor, 'report.delete', 'report', publicId);
    return { ok: true };
  }
}

@ApiTags('Reports')
@Controller({ path: 'reports', version: '1' })
export class ReportsController {
  constructor(private readonly svc: ReportsService) {}

  @Get() @Perms('report.read', 'report.read.own')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('report.read', 'report.read.own')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Post() @Perms('report.manage') @ApiZodBody(reportSchema)
  create(@CurrentActor() a: Actor, @ZBody(reportSchema) dto: z.infer<typeof reportSchema>) { return this.svc.create(a, dto); }

  @Patch(':id') @Perms('report.manage') @ApiZodBody(reportSchema.partial())
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(reportSchema.partial()) dto: Partial<z.infer<typeof reportSchema>>) { return this.svc.update(a, id, dto); }

  @Post(':id/publish') @Perms('report.manage')
  publish(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.publish(a, id, true); }

  @Post(':id/unpublish') @Perms('report.manage')
  unpublish(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.publish(a, id, false); }

  @Delete(':id') @Perms('report.manage')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.remove(a, id); }
}

@Module({ controllers: [ReportsController], providers: [ReportsService] })
export class ReportsModule {}
