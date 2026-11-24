import { Controller, Delete, Get, Injectable, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { CONTENT_STATUSES } from '@tsr/shared';
import { randomBytes } from 'crypto';
import { AuditService, diff } from '../../common/audit.service';
import { Actor, can, CurrentActor, Perms } from '../../common/auth/actor';
import { BadRequest, Forbidden, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { CacheService } from '../../common/redis.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { LOCATION_INCLUDE, presentLocation } from '../public/public.service';
import { QueueService } from '../queue/queue.module';
import { bodyText, evaluateQuality, QualityReport } from './quality';

const RESERVED = new Set([
  'admin', 'client', 'freelancer', 'api', 'services', 'blog', 'portfolio', 'case-studies', 'pricing', 'careers', 'contact', 'login',
  'register', 'locations', 'about', 'privacy-policy', 'terms-and-conditions', 'refund-policy', 'sitemap.xml', 'robots.txt',
  'forgot-password', 'reset-password', 'verify-email', 'join-as-freelancer',
]);

const opt = (max: number) => z.string().trim().max(max).nullable().optional();
const longText = z.string().max(100_000).nullable().optional();
const fk = z.coerce.number().int().positive();

export const locationSchema = z.object({
  countryId: fk,
  stateId: fk.nullable().optional(),
  cityId: fk.nullable().optional(),
  slug: z.string().trim().toLowerCase().min(3).max(191).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  primaryKeyword: z.string().trim().min(3).max(160),
  secondaryKeywords: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  seoTitle: z.string().trim().min(10).max(70),
  metaDescription: z.string().trim().min(30).max(170),
  h1: z.string().trim().min(5).max(200),
  heroDescription: opt(2000),
  introduction: longText,
  localChallenges: longText,
  industryInfo: longText,
  ctaTitle: opt(200),
  ctaText: opt(2000),
  ctaButtonLabel: opt(60),
  ctaButtonUrl: opt(500),
  heroImageUrl: opt(500),
  galleryImages: z.array(z.string().max(500)).max(20).optional(),
  canonicalUrl: opt(500),
  robotsIndex: z.boolean().optional(),
  robotsFollow: z.boolean().optional(),
  schemaSettings: z
    .object({
      serviceType: z.string().max(160).optional(),
      areaServed: z.string().max(160).optional(),
      includeFaqSchema: z.boolean().optional(),
    })
    .optional(),
  services: z.array(z.object({ serviceId: fk, customDescription: opt(2000) })).max(20).optional(),
  faqs: z.array(z.object({ question: z.string().trim().min(5).max(300), answer: z.string().trim().min(10).max(5000) })).max(30).optional(),
  links: z.array(z.object({ label: z.string().trim().min(1).max(160), url: z.string().trim().max(500) })).max(30).optional(),
  caseStudyIds: z.array(fk).max(10).optional(),
  testimonialIds: z.array(fk).max(10).optional(),
});
type LocationDto = z.infer<typeof locationSchema>;

const listSchema = listQuery({ status: z.enum(CONTENT_STATUSES).optional(), countryId: z.coerce.number().int().optional() });
const bulkSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(20),
  action: z.enum(['publish', 'unpublish', 'archive', 'submit-review']),
  confirm: z.literal('CONFIRM', { errorMap: () => ({ message: 'Type CONFIRM to run a bulk operation' }) }),
});

@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: CacheService,
    private readonly queue: QueueService,
  ) {}

  private async find(actor: Actor, publicId: string) {
    const loc = await this.prisma.locationPage.findFirst({ where: { publicId, organizationId: actor.orgId, deletedAt: null }, include: LOCATION_INCLUDE });
    if (!loc) throw NotFound('Location page');
    return loc;
  }

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const where: Prisma.LocationPageWhereInput = {
      organizationId: actor.orgId,
      deletedAt: null,
      ...(q.status ? { status: q.status } : {}),
      ...(q.countryId ? { countryId: q.countryId } : {}),
      ...(q.search ? { OR: [{ slug: { contains: q.search } }, { h1: { contains: q.search } }, { primaryKeyword: { contains: q.search } }] } : {}),
    };
    const sort = ['updatedAt', 'createdAt', 'slug', 'qualityScore', 'publishedAt'].includes(q.sort ?? '') ? q.sort! : 'updatedAt';
    const [data, total] = await Promise.all([
      this.prisma.locationPage.findMany({
        where,
        orderBy: { [sort]: q.order },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: {
          publicId: true, slug: true, h1: true, primaryKeyword: true, status: true, robotsIndex: true, qualityScore: true, updatedAt: true, publishedAt: true,
          country: { select: { name: true } }, city: { select: { name: true } },
        },
      }),
      this.prisma.locationPage.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async get(actor: Actor, publicId: string) {
    const loc = await this.find(actor, publicId);
    return {
      ...loc,
      services: loc.services.map((s) => ({ serviceId: s.serviceId, customDescription: s.customDescription, name: s.service.name })),
      caseStudyIds: loc.caseStudies.map((c) => c.caseStudyId),
      testimonialIds: loc.testimonials.map((t) => t.testimonialId),
    };
  }

  private async validateRefs(actor: Actor, dto: Partial<LocationDto>, selfId?: number) {
    if (dto.slug) {
      if (RESERVED.has(dto.slug)) throw Unprocessable(`"${dto.slug}" is a reserved URL`);
      const clash = await this.prisma.page.findFirst({ where: { organizationId: actor.orgId, slug: dto.slug, deletedAt: null } });
      if (clash) throw Unprocessable('A CMS page already uses this slug');
      const dup = await this.prisma.locationPage.findFirst({ where: { organizationId: actor.orgId, slug: dto.slug, ...(selfId ? { id: { not: selfId } } : {}) } });
      if (dup) throw Unprocessable('Another location page already uses this slug');
    }
    if (dto.cityId && dto.countryId) {
      const city = await this.prisma.city.findUnique({ where: { id: dto.cityId } });
      if (!city || city.countryId !== dto.countryId) throw BadRequest('City does not belong to the selected country');
    }
  }

  private relationData(dto: Partial<LocationDto>, mode: 'create' | 'update') {
    const replace = <T>(items: T[] | undefined) => (items === undefined ? undefined : mode === 'create' ? { create: items } : { deleteMany: {}, create: items });
    return {
      services: replace(dto.services?.map((s, i) => ({ serviceId: s.serviceId, customDescription: s.customDescription ?? null, sortOrder: i }))),
      faqs: replace(dto.faqs?.map((f, i) => ({ ...f, sortOrder: i }))),
      links: replace(dto.links?.map((l, i) => ({ ...l, sortOrder: i }))),
      caseStudies: replace(dto.caseStudyIds?.map((caseStudyId) => ({ caseStudyId }))),
      testimonials: replace(dto.testimonialIds?.map((testimonialId) => ({ testimonialId }))),
    };
  }

  private scalarData(dto: Partial<LocationDto>) {
    const { services: _s, faqs: _f, links: _l, caseStudyIds: _c, testimonialIds: _t, secondaryKeywords, galleryImages, schemaSettings, ...rest } = dto;
    return {
      ...rest,
      ...(secondaryKeywords !== undefined ? { secondaryKeywords } : {}),
      ...(galleryImages !== undefined ? { galleryImages } : {}),
      ...(schemaSettings !== undefined ? { schemaSettings } : {}),
    };
  }

  async create(actor: Actor, dto: LocationDto) {
    await this.validateRefs(actor, dto);
    const row = await this.prisma.locationPage.create({
      data: {
        ...(this.scalarData(dto) as Prisma.LocationPageUncheckedCreateInput),
        organizationId: actor.orgId,
        status: 'DRAFT',
        robotsIndex: dto.robotsIndex ?? false,
        createdById: actor.userId,
        updatedById: actor.userId,
        ...this.relationData(dto, 'create'),
      } as Prisma.LocationPageUncheckedCreateInput,
    });
    await this.audit.log(actor, 'location.create', 'location_page', row.publicId, { slug: row.slug });
    await this.runQuality(row.id);
    return this.get(actor, row.publicId);
  }

  async update(actor: Actor, publicId: string, dto: Partial<LocationDto>) {
    const existing = await this.find(actor, publicId);
    // Editing live pages goes live immediately, so it needs publish rights
    if (existing.status === 'PUBLISHED' && !can(actor, 'location.publish')) {
      throw Forbidden('This page is published. Ask an SEO Manager to unpublish it or make the change.');
    }
    await this.validateRefs(actor, { ...dto, countryId: dto.countryId ?? existing.countryId }, existing.id);
    await this.snapshot(actor, existing);
    const row = await this.prisma.locationPage.update({
      where: { id: existing.id },
      data: { ...(this.scalarData(dto) as Prisma.LocationPageUncheckedUpdateInput), updatedById: actor.userId, version: { increment: 1 }, ...this.relationData(dto, 'update') } as Prisma.LocationPageUncheckedUpdateInput,
    });
    await this.audit.log(actor, 'location.update', 'location_page', publicId, diff(existing as never, row as never));
    const report = await this.runQuality(row.id);
    // A published page that drops below the quality bar is pulled from the index (noindex), never silently left
    if (row.status === 'PUBLISHED' && row.robotsIndex && !report.passed) {
      await this.prisma.locationPage.update({ where: { id: row.id }, data: { robotsIndex: false } });
    }
    if (row.status === 'PUBLISHED') await this.invalidate(row.slug);
    return this.get(actor, publicId);
  }

  private async snapshot(actor: Actor, existing: { id: number }) {
    const version = (await this.prisma.contentRevision.count({ where: { entityType: 'locationPage', entityId: existing.id } })) + 1;
    await this.prisma.contentRevision.create({
      data: { entityType: 'locationPage', entityId: existing.id, version, snapshot: JSON.parse(JSON.stringify(existing)), createdById: actor.userId },
    });
  }

  async runQuality(id: number): Promise<QualityReport> {
    const loc = await this.prisma.locationPage.findUniqueOrThrow({
      where: { id },
      include: { faqs: true, services: true, city: true, state: true, country: true },
    });
    const [peers, minWords, maxSim] = await Promise.all([
      this.prisma.locationPage.findMany({
        where: { organizationId: loc.organizationId, deletedAt: null, id: { not: id }, status: { in: ['PUBLISHED', 'IN_REVIEW', 'DRAFT'] } },
        include: { faqs: true, city: true, state: true, country: true },
        take: 2000,
      }),
      this.prisma.systemSetting.findUnique({ where: { key: 'location.minWords' } }),
      this.prisma.systemSetting.findUnique({ where: { key: 'location.maxSimilarity' } }),
    ]);
    const places = (l: { city: { name: string } | null; state: { name: string } | null; country: { name: string } }) =>
      [l.city?.name, l.state?.name, l.country.name].filter(Boolean) as string[];
    const report = evaluateQuality(
      { ...loc, faqs: loc.faqs, serviceCount: loc.services.length, placeNames: places(loc) },
      peers.map((p) => ({ id: p.id, slug: p.slug, seoTitle: p.seoTitle, metaDescription: p.metaDescription, h1: p.h1, text: bodyText({ ...p, faqs: p.faqs }), placeNames: places(p) })),
      { minWords: Number(minWords?.value ?? 600), maxSimilarity: Number(maxSim?.value ?? 0.6) },
    );
    await this.prisma.locationPage.update({ where: { id }, data: { qualityScore: report.score, qualityReport: report as never } });
    return report;
  }

  async quality(actor: Actor, publicId: string) {
    const loc = await this.find(actor, publicId);
    return this.runQuality(loc.id);
  }

  async transition(actor: Actor, publicId: string, action: 'publish' | 'unpublish' | 'archive' | 'submit-review') {
    const loc = await this.find(actor, publicId);
    if (action !== 'submit-review' && !can(actor, 'location.publish')) throw Forbidden();
    let data: Prisma.LocationPageUpdateInput;
    switch (action) {
      case 'submit-review':
        if (!['DRAFT', 'UNPUBLISHED'].includes(loc.status)) throw Unprocessable(`Cannot submit a ${loc.status} page for review`);
        data = { status: 'IN_REVIEW' };
        break;
      case 'publish': {
        if (loc.status === 'ARCHIVED') throw Unprocessable('Restore archived pages to draft before publishing');
        const report = await this.runQuality(loc.id);
        if (loc.robotsIndex && !report.passed) {
          throw Unprocessable('Quality checks failed. Fix the errors or set the page to noindex before publishing.', report.issues.filter((i) => i.level === 'error'));
        }
        data = { status: 'PUBLISHED', publishedAt: loc.publishedAt ?? new Date(), reviewedById: actor.userId, reviewedAt: new Date() };
        break;
      }
      case 'unpublish':
        if (loc.status !== 'PUBLISHED') throw Unprocessable('Page is not published');
        data = { status: 'UNPUBLISHED' };
        break;
      case 'archive':
        data = { status: 'ARCHIVED', robotsIndex: false };
        break;
    }
    await this.prisma.locationPage.update({ where: { id: loc.id }, data });
    await this.audit.log(actor, `location.${action}`, 'location_page', publicId, { from: loc.status });
    await this.invalidate(loc.slug);
    return this.get(actor, publicId);
  }

  async bulk(actor: Actor, body: z.infer<typeof bulkSchema>) {
    const results: { id: string; ok: boolean; error?: string }[] = [];
    for (const id of body.ids) {
      try {
        await this.transition(actor, id, body.action);
        results.push({ id, ok: true });
      } catch (e) {
        results.push({ id, ok: false, error: (e as Error).message });
      }
    }
    await this.audit.log(actor, 'location.bulk', 'location_page', null, { action: body.action, results });
    return { results, succeeded: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length };
  }

  async duplicate(actor: Actor, publicId: string) {
    const src = await this.find(actor, publicId);
    const suffix = randomBytes(3).toString('hex');
    const copy = await this.prisma.locationPage.create({
      data: {
        organizationId: src.organizationId,
        countryId: src.countryId,
        stateId: src.stateId,
        cityId: src.cityId,
        slug: `${src.slug}-copy-${suffix}`.slice(0, 191),
        primaryKeyword: src.primaryKeyword,
        secondaryKeywords: src.secondaryKeywords ?? undefined,
        seoTitle: `[COPY] ${src.seoTitle}`.slice(0, 70),
        metaDescription: `[COPY — rewrite] ${src.metaDescription}`.slice(0, 170),
        h1: `[COPY] ${src.h1}`.slice(0, 200),
        heroDescription: src.heroDescription,
        introduction: src.introduction,
        localChallenges: src.localChallenges,
        industryInfo: src.industryInfo,
        ctaTitle: src.ctaTitle,
        ctaText: src.ctaText,
        ctaButtonLabel: src.ctaButtonLabel,
        ctaButtonUrl: src.ctaButtonUrl,
        heroImageUrl: src.heroImageUrl,
        galleryImages: src.galleryImages ?? undefined,
        schemaSettings: src.schemaSettings ?? undefined,
        // Copies are always non-indexed drafts and must be rewritten before publishing
        status: 'DRAFT',
        robotsIndex: false,
        robotsFollow: src.robotsFollow,
        createdById: actor.userId,
        updatedById: actor.userId,
        services: { create: src.services.map((s) => ({ serviceId: s.serviceId, customDescription: s.customDescription, sortOrder: s.sortOrder })) },
        faqs: { create: src.faqs.map((f) => ({ question: f.question, answer: f.answer, sortOrder: f.sortOrder })) },
        links: { create: src.links.map((l) => ({ label: l.label, url: l.url, sortOrder: l.sortOrder })) },
      },
    });
    await this.audit.log(actor, 'location.duplicate', 'location_page', copy.publicId, { from: publicId });
    await this.runQuality(copy.id);
    return this.get(actor, copy.publicId);
  }

  async preview(actor: Actor, publicId: string) {
    return presentLocation(await this.find(actor, publicId));
  }

  async revisions(actor: Actor, publicId: string) {
    const loc = await this.find(actor, publicId);
    return this.prisma.contentRevision.findMany({
      where: { entityType: 'locationPage', entityId: loc.id },
      orderBy: { version: 'desc' },
      take: 50,
      select: { id: true, version: true, createdAt: true, createdById: true },
    });
  }

  async remove(actor: Actor, publicId: string) {
    const loc = await this.find(actor, publicId);
    if (!can(actor, 'location.publish')) throw Forbidden();
    await this.prisma.locationPage.update({ where: { id: loc.id }, data: { deletedAt: new Date(), status: 'ARCHIVED', robotsIndex: false } });
    await this.audit.log(actor, 'location.delete', 'location_page', publicId);
    await this.invalidate(loc.slug);
    return { ok: true };
  }

  private async invalidate(slug: string) {
    await this.cache.invalidatePrefix('public:');
    await this.queue.revalidateWeb(['locations', `location:${slug}`, 'site'], [`/${slug}`]);
  }
}

@ApiTags('Admin · Location SEO')
@Controller({ path: 'admin/locations', version: '1' })
export class LocationsController {
  constructor(private readonly svc: LocationsService) {}

  @Get() @Perms('location.read')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.svc.list(a, q); }

  @Get(':id') @Perms('location.read')
  get(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.get(a, id); }

  @Get(':id/preview') @Perms('location.read')
  preview(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.preview(a, id); }

  @Get(':id/revisions') @Perms('location.read')
  revisions(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.revisions(a, id); }

  @Post(':id/quality') @Perms('location.read')
  quality(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.quality(a, id); }

  @Post() @Perms('location.write') @ApiZodBody(locationSchema)
  create(@CurrentActor() a: Actor, @ZBody(locationSchema) dto: LocationDto) { return this.svc.create(a, dto); }

  @Patch(':id') @Perms('location.write') @ApiZodBody(locationSchema.partial())
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(locationSchema.partial()) dto: Partial<LocationDto>) { return this.svc.update(a, id, dto); }

  @Post(':id/submit-review') @Perms('location.write')
  submit(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.transition(a, id, 'submit-review'); }

  @Post(':id/publish') @Perms('location.publish')
  publish(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.transition(a, id, 'publish'); }

  @Post(':id/unpublish') @Perms('location.publish')
  unpublish(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.transition(a, id, 'unpublish'); }

  @Post(':id/archive') @Perms('location.publish')
  archive(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.transition(a, id, 'archive'); }

  @Post(':id/duplicate') @Perms('location.write')
  duplicate(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.duplicate(a, id); }

  @Post('bulk') @Perms('location.write') @ApiZodBody(bulkSchema)
  bulk(@CurrentActor() a: Actor, @ZBody(bulkSchema) body: z.infer<typeof bulkSchema>) { return this.svc.bulk(a, body); }

  @Delete(':id') @Perms('location.publish')
  remove(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.remove(a, id); }
}

@Module({ controllers: [LocationsController], providers: [LocationsService] })
export class LocationsModule {}
