import { Body, Controller, Delete, Get, Injectable, Param, Patch, Post, Query, Type } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PermissionKey } from '@tsr/shared';
import { AnyZodObject, ZodTypeAny, z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import { AuditService, diff } from '../../common/audit.service';
import { Actor, can, CurrentActor, Perms } from '../../common/auth/actor';
import { Forbidden, NotFound } from '../../common/errors';
import { paginated, paginationSchema } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { CacheService } from '../../common/redis.service';
import { idParam, ZodValidationPipe } from '../../common/zod';
import { QueueService } from '../queue/queue.module';

export interface CrudContext {
  actor: Actor;
  prisma: PrismaService;
  existing?: Record<string, unknown> | null;
}

export interface ResourceDef {
  /** URL segment under /api/v1/admin */
  path: string;
  /** Prisma delegate name, e.g. 'service' */
  model: string;
  tag: string;
  read: PermissionKey[];
  write: PermissionKey[];
  /** Additional permission needed to set status=PUBLISHED */
  publish?: PermissionKey[];
  schema: AnyZodObject;
  /** Extra list filters (validated query params mapped 1:1 to where clauses) */
  filters?: Record<string, ZodTypeAny>;
  searchFields: string[];
  sortFields?: string[];
  defaultSort?: string;
  orgScoped?: boolean;
  softDelete?: boolean;
  include?: Record<string, unknown>;
  listInclude?: Record<string, unknown>;
  /** Map validated DTO into Prisma data (nested writes etc.) */
  toData?: (dto: Record<string, unknown>, mode: 'create' | 'update', ctx: CrudContext) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** Business-rule validation; throw to reject */
  validate?: (merged: Record<string, unknown>, ctx: CrudContext) => void | Promise<void>;
  /** Model has a publishedAt column set on first publish (default true when status exists) */
  hasPublishedAt?: boolean;
  /** Store a content revision before each update */
  revisions?: boolean;
  /** Next.js cache tags to revalidate after writes */
  tags?: string[];
}

const PUBLISHED = 'PUBLISHED';

@Injectable()
export class CrudService {
  constructor(
    readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: CacheService,
    private readonly queue: QueueService,
  ) {}

  private delegate(def: ResourceDef) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (this.prisma as any)[def.model];
  }

  private baseWhere(def: ResourceDef, actor: Actor): Record<string, unknown> {
    return { ...(def.orgScoped !== false ? { organizationId: actor.orgId } : {}), ...(def.softDelete ? { deletedAt: null } : {}) };
  }

  async list(def: ResourceDef, actor: Actor, q: Record<string, unknown>) {
    const p = q as { page: number; pageSize: number; search?: string; sort?: string; order: 'asc' | 'desc' };
    const where: Record<string, unknown> = { ...this.baseWhere(def, actor) };
    for (const key of Object.keys(def.filters ?? {})) if (q[key] !== undefined && q[key] !== '') where[key] = q[key];
    if (p.search && def.searchFields.length) where.OR = def.searchFields.map((f) => ({ [f]: { contains: p.search } }));
    const sort = p.sort && (def.sortFields ?? []).includes(p.sort) ? p.sort : def.defaultSort ?? 'id';
    const d = this.delegate(def);
    const [data, total] = await Promise.all([
      d.findMany({ where, orderBy: { [sort]: p.order }, skip: (p.page - 1) * p.pageSize, take: p.pageSize, include: def.listInclude }),
      d.count({ where }),
    ]);
    return paginated(data, total, p as never);
  }

  async get(def: ResourceDef, actor: Actor, id: number) {
    const row = await this.delegate(def).findFirst({ where: { id, ...this.baseWhere(def, actor) }, include: def.include });
    if (!row) throw NotFound(def.tag);
    return row;
  }

  private checkPublish(def: ResourceDef, actor: Actor, dto: Record<string, unknown>, existing?: Record<string, unknown> | null) {
    const goingLive = dto.status === PUBLISHED && existing?.status !== PUBLISHED;
    if (!goingLive) return;
    if (def.publish && !can(actor, ...def.publish)) throw Forbidden('You can save drafts but not publish this content');
    if (def.hasPublishedAt !== false && !existing?.publishedAt) dto.publishedAt = new Date();
  }

  async create(def: ResourceDef, actor: Actor, dto: Record<string, unknown>) {
    const ctx = { actor, prisma: this.prisma, existing: null };
    if (def.validate) await def.validate(dto, ctx);
    this.checkPublish(def, actor, dto, null);
    const data = def.toData ? await def.toData({ ...dto }, 'create', ctx) : { ...dto };
    if (def.orgScoped !== false) data.organizationId = actor.orgId;
    const row = await this.delegate(def).create({ data, include: def.include });
    await this.audit.log(actor, `${def.model}.create`, def.model, row.id, diff(null, dto));
    await this.afterWrite(def);
    return row;
  }

  async update(def: ResourceDef, actor: Actor, id: number, dto: Record<string, unknown>) {
    const existing = await this.get(def, actor, id);
    const ctx = { actor, prisma: this.prisma, existing };
    if (def.validate) await def.validate({ ...existing, ...dto }, ctx);
    this.checkPublish(def, actor, dto, existing);
    const data = def.toData ? await def.toData({ ...dto }, 'update', ctx) : { ...dto };
    if (def.revisions) {
      const version = (await this.prisma.contentRevision.count({ where: { entityType: def.model, entityId: id } })) + 1;
      await this.prisma.contentRevision.create({
        data: { entityType: def.model, entityId: id, version, snapshot: JSON.parse(JSON.stringify(existing)), createdById: actor.userId },
      });
    }
    const row = await this.delegate(def).update({ where: { id }, data, include: def.include });
    await this.audit.log(actor, `${def.model}.update`, def.model, id, diff(existing as never, row));
    await this.afterWrite(def);
    return row;
  }

  async remove(def: ResourceDef, actor: Actor, id: number) {
    await this.get(def, actor, id);
    if (def.softDelete) await this.delegate(def).update({ where: { id }, data: { deletedAt: new Date(), ...(def.schema.shape.status ? { status: 'ARCHIVED' } : {}) } });
    else await this.delegate(def).delete({ where: { id } });
    await this.audit.log(actor, `${def.model}.delete`, def.model, id);
    await this.afterWrite(def);
    return { ok: true };
  }

  async revisions(def: ResourceDef, actor: Actor, id: number) {
    await this.get(def, actor, id);
    return this.prisma.contentRevision.findMany({
      where: { entityType: def.model, entityId: id },
      orderBy: { version: 'desc' },
      take: 50,
      select: { id: true, version: true, createdAt: true, createdById: true, changeSummary: true },
    });
  }

  private async afterWrite(def: ResourceDef) {
    await this.cache.invalidatePrefix('public:');
    await this.queue.revalidateWeb(def.tags ?? ['site']);
  }
}

/** Builds a fully-guarded REST controller for a resource definition. */
export function createCrudController(def: ResourceDef): Type<unknown> {
  const listSchema = paginationSchema.extend(def.filters ?? {});
  const updateSchema = def.schema.partial();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const jsonSchema = (s: ZodTypeAny) => (zodToJsonSchema as any)(s, { target: 'openApi3', $refStrategy: 'none' }) as never;

  @ApiTags(`Admin · ${def.tag}`)
  @Controller({ path: `admin/${def.path}`, version: '1' })
  class GeneratedCrudController {
    constructor(readonly crud: CrudService) {}

    @Get()
    @Perms(...def.read)
    @ApiOperation({ summary: `List ${def.tag} (paginated, searchable)` })
    list(@CurrentActor() actor: Actor, @Query(new ZodValidationPipe(listSchema)) q: Record<string, unknown>) {
      return this.crud.list(def, actor, q);
    }

    @Get(':id')
    @Perms(...def.read)
    get(@CurrentActor() actor: Actor, @Param('id', new ZodValidationPipe(idParam)) id: number) {
      return this.crud.get(def, actor, id);
    }

    @Get(':id/revisions')
    @Perms(...def.read)
    revisions(@CurrentActor() actor: Actor, @Param('id', new ZodValidationPipe(idParam)) id: number) {
      return this.crud.revisions(def, actor, id);
    }

    @Post()
    @Perms(...def.write)
    @ApiBody({ schema: jsonSchema(def.schema) })
    create(@CurrentActor() actor: Actor, @Body(new ZodValidationPipe(def.schema)) dto: Record<string, unknown>) {
      return this.crud.create(def, actor, dto);
    }

    @Patch(':id')
    @Perms(...def.write)
    @ApiBody({ schema: jsonSchema(updateSchema) })
    update(
      @CurrentActor() actor: Actor,
      @Param('id', new ZodValidationPipe(idParam)) id: number,
      @Body(new ZodValidationPipe(updateSchema)) dto: Record<string, unknown>,
    ) {
      return this.crud.update(def, actor, id, dto);
    }

    @Delete(':id')
    @Perms(...def.write)
    remove(@CurrentActor() actor: Actor, @Param('id', new ZodValidationPipe(idParam)) id: number) {
      return this.crud.remove(def, actor, id);
    }
  }

  Object.defineProperty(GeneratedCrudController, 'name', { value: `${def.tag.replace(/[^A-Za-z]/g, '')}CrudController` });
  return GeneratedCrudController;
}

export { z };
