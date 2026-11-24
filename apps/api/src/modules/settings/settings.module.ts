import { Controller, Get, Injectable, Module, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import { Actor, CurrentActor, Perms } from '../../common/auth/actor';
import { BadRequest } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { CacheService, RedisService } from '../../common/redis.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { StorageService } from '../storage/storage.service';
import { EmailService } from '../email/email.service';

const orgSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  legalName: z.string().trim().max(200).nullable().optional(),
  email: z.string().email().max(191).nullable().optional(),
  phone: z.string().max(32).nullable().optional(),
  website: z.string().url().max(255).nullable().optional(),
  addressLine1: z.string().max(255).nullable().optional(),
  addressLine2: z.string().max(255).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  stateCode: z.string().max(4).nullable().optional(),
  countryCode: z.string().length(2).nullable().optional(),
  postalCode: z.string().max(16).nullable().optional(),
  gstin: z.string().regex(/^[0-9A-Z]{15}$/, 'GSTIN must be 15 characters').nullable().optional(),
  pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN').nullable().optional(),
  defaultCurrency: z.string().length(3).optional(),
  timezone: z.string().max(64).optional(),
  logoUrl: z.string().max(500).nullable().optional(),
});

/** Settings that may be edited through the generic endpoint, with their validators. */
const SETTING_VALIDATORS: Record<string, z.ZodTypeAny> = {
  'site.contact': z.object({ email: z.string().max(191), phone: z.string().max(40), whatsapp: z.string().max(40), address: z.string().max(500) }).partial(),
  'site.social': z.record(z.string().max(300)),
  'invoice.prefix': z.string().regex(/^[A-Z0-9-]{1,10}$/),
  'invoice.terms': z.string().max(5000),
  'location.minWords': z.number().int().min(100).max(5000),
  'location.maxSimilarity': z.number().min(0.1).max(0.95),
};

type Health = { provider: string; status: 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNCONFIGURED'; message?: string; latencyMs?: number };

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly cache: CacheService,
    private readonly redis: RedisService,
    private readonly storage: StorageService,
    private readonly email: EmailService,
  ) {}

  async get(actor: Actor) {
    const [org, settings] = await Promise.all([
      this.prisma.organization.findUniqueOrThrow({ where: { id: actor.orgId } }),
      this.prisma.systemSetting.findMany({ orderBy: { key: 'asc' } }),
    ]);
    return { organization: org, settings };
  }

  async updateOrg(actor: Actor, dto: z.infer<typeof orgSchema>) {
    const org = await this.prisma.organization.update({ where: { id: actor.orgId }, data: dto });
    await this.audit.log(actor, 'settings.organization_updated', 'organization', org.publicId, dto);
    await this.cache.invalidatePrefix('public:');
    return org;
  }

  async setSetting(actor: Actor, key: string, value: unknown) {
    const validator = SETTING_VALIDATORS[key];
    if (!validator) throw BadRequest('Unknown setting key');
    const parsed = validator.safeParse(value);
    if (!parsed.success) throw BadRequest('Invalid setting value', parsed.error.issues);
    const before = await this.prisma.systemSetting.findUnique({ where: { key } });
    await this.prisma.systemSetting.upsert({ where: { key }, update: { value: parsed.data, updatedById: actor.userId }, create: { key, value: parsed.data, updatedById: actor.userId } });
    await this.audit.log(actor, 'settings.updated', 'system_setting', key, { from: before?.value, to: parsed.data });
    await this.cache.invalidatePrefix('public:');
    return { ok: true };
  }

  /** Integration status. Credentials are never returned — only whether they are configured. */
  async integrations(): Promise<Health[]> {
    const time = async (provider: string, fn: () => Promise<{ ok: boolean; message?: string }>): Promise<Health> => {
      const t = Date.now();
      try {
        const r = await fn();
        return { provider, status: r.ok ? 'HEALTHY' : 'DOWN', message: r.message, latencyMs: Date.now() - t };
      } catch (e) {
        return { provider, status: 'DOWN', message: (e as Error).message, latencyMs: Date.now() - t };
      }
    };
    const configured = (provider: string, ok: boolean, note: string): Health => ({ provider, status: ok ? 'HEALTHY' : 'UNCONFIGURED', message: ok ? `${note} (credentials present; live call not verified)` : 'Awaiting credentials' });

    const results: Health[] = await Promise.all([
      time('mysql', async () => { await this.prisma.$queryRaw`SELECT 1`; return { ok: true }; }),
      time('redis', async () => ({ ok: (await this.redis.client.ping()) === 'PONG' })),
      time('object-storage', () => this.storage.health()),
      Promise.resolve(configured('email', env.EMAIL_PROVIDER === 'smtp' || !!env.RESEND_API_KEY, `Provider: ${env.EMAIL_PROVIDER}`)),
      Promise.resolve(configured('razorpay', !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET), 'Razorpay')),
      Promise.resolve(configured('stripe', !!(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET), 'Stripe')),
      Promise.resolve(configured('turnstile', !!env.TURNSTILE_SECRET_KEY, 'Cloudflare Turnstile')),
      Promise.resolve(configured('google-search-console', !!(env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 && env.GSC_SITE_URL), 'Search Console (adapter pending)')),
      Promise.resolve(configured('google-analytics-4', !!(env.GOOGLE_SERVICE_ACCOUNT_JSON_BASE64 && env.GA4_PROPERTY_ID), 'GA4 Data API (adapter pending)')),
    ]);
    await this.prisma.integrationHealthCheck.createMany({
      data: results.map((r) => ({ provider: r.provider, status: r.status, latencyMs: r.latencyMs, message: r.message?.slice(0, 500) })),
    });
    return results;
  }

  async emailLogs(q: z.infer<typeof emailListSchema>) {
    const where = { ...(q.status ? { status: q.status } : {}), ...(q.search ? { toEmail: { contains: q.search } } : {}) };
    const [data, total] = await Promise.all([
      this.prisma.emailLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      this.prisma.emailLog.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async retryEmail(actor: Actor, id: number) {
    await this.prisma.emailLog.update({ where: { id }, data: { status: 'QUEUED' } });
    await this.email.deliver(id).catch(() => undefined);
    await this.audit.log(actor, 'email.retry', 'email_log', id);
    return this.prisma.emailLog.findUnique({ where: { id } });
  }
}

const emailListSchema = listQuery({ status: z.enum(['QUEUED', 'SENT', 'FAILED']).optional() });
const auditListSchema = listQuery({ entityType: z.string().max(60).optional(), entityId: z.string().max(60).optional(), action: z.string().max(100).optional(), actorId: z.string().uuid().optional() });

@ApiTags('Admin · Settings')
@Controller({ path: 'admin/settings', version: '1' })
export class SettingsController {
  constructor(private readonly svc: SettingsService) {}

  @Get() @Perms('settings.read')
  get(@CurrentActor() a: Actor) { return this.svc.get(a); }

  @Patch('organization') @Perms('settings.manage') @ApiZodBody(orgSchema)
  org(@CurrentActor() a: Actor, @ZBody(orgSchema) dto: z.infer<typeof orgSchema>) { return this.svc.updateOrg(a, dto); }

  @Put('system/:key') @Perms('settings.manage')
  set(@CurrentActor() a: Actor, @Param('key') key: string, @ZBody(z.object({ value: z.unknown() })) body: { value: unknown }) { return this.svc.setSetting(a, key, body.value); }

  @Get('integrations') @Perms('settings.read', 'integration.manage')
  integrations() { return this.svc.integrations(); }

  @Get('email-logs') @Perms('settings.read')
  emails(@ZQuery(emailListSchema) q: z.infer<typeof emailListSchema>) { return this.svc.emailLogs(q); }

  @Post('email-logs/:id/retry') @Perms('settings.manage')
  retry(@CurrentActor() a: Actor, @Param('id') id: string) { return this.svc.retryEmail(a, Number(id)); }
}

@ApiTags('Admin · Audit')
@Controller({ path: 'admin/audit-logs', version: '1' })
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @Get() @Perms('audit.read')
  async list(@CurrentActor() a: Actor, @ZQuery(auditListSchema) q: z.infer<typeof auditListSchema>) {
    const actorUser = q.actorId ? await this.prisma.user.findUnique({ where: { publicId: q.actorId }, select: { id: true } }) : null;
    const where = {
      OR: [{ organizationId: a.orgId }, { organizationId: null }],
      ...(q.entityType ? { entityType: q.entityType } : {}),
      ...(q.entityId ? { entityId: q.entityId } : {}),
      ...(q.action ? { action: { startsWith: q.action } } : {}),
      ...(actorUser ? { actorId: actorUser.id } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      this.prisma.auditLog.count({ where }),
    ]);
    const actors = await this.prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.actorId).filter(Boolean) as number[])] } }, select: { id: true, fullName: true, email: true } });
    const byId = new Map(actors.map((u) => [u.id, u]));
    return paginated(rows.map((r) => ({ ...r, actor: r.actorId ? byId.get(r.actorId) ?? null : null })), total, q);
  }
}

@Module({ controllers: [SettingsController, AuditController], providers: [SettingsService] })
export class SettingsModule {}
