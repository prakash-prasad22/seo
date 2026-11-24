import { Injectable, Logger } from '@nestjs/common';
import type { PermissionKey } from '@tsr/shared';
import { env } from '../../config/env';
import { randomToken, sha256 } from '../crypto.util';
import { PrismaService } from '../prisma.service';
import { RedisService } from '../redis.service';
import type { Actor } from './actor';

const CACHE_TTL = 60; // seconds — short so revocations/permission changes apply quickly
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;
const UNAPPROVED_FREELANCER_DENY: PermissionKey[] = ['job.apply', 'assignment.own', 'payout.read.own'];

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  ttlMs() {
    return env.SESSION_TTL_HOURS * 3600 * 1000;
  }

  async create(userId: number, ip?: string, userAgent?: string) {
    const token = randomToken(32);
    const expiresAt = new Date(Date.now() + this.ttlMs());
    const session = await this.prisma.session.create({
      data: { tokenHash: sha256(token), userId, ipAddress: ip?.slice(0, 45), userAgent: userAgent?.slice(0, 500), expiresAt },
    });
    return { token, expiresAt, session };
  }

  private cacheKey(hash: string) {
    return `sess:${hash}`;
  }

  /** Resolve a raw cookie token into an Actor, or null if invalid/expired/revoked. */
  async resolve(token: string): Promise<Actor | null> {
    if (!token || token.length > 200) return null;
    const hash = sha256(token);
    const cached = await this.redis.client.get(this.cacheKey(hash)).catch(() => null);
    if (cached) return JSON.parse(cached) as Actor;

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hash },
      include: {
        user: {
          include: {
            roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
            clientContacts: { select: { clientId: true, client: { select: { deletedAt: true } } } },
            freelancerProfile: { select: { id: true, approvalStatus: true } },
          },
        },
      },
    });
    if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
    const u = session.user;
    if (u.deletedAt || (u.status !== 'ACTIVE' && u.status !== 'PENDING_VERIFICATION')) return null;

    const emailVerified = !!u.emailVerifiedAt;
    let permissions = [...new Set(u.roles.flatMap((r) => r.role.permissions.map((p) => p.permission.key)))];
    // Unverified accounts can only use permission-free endpoints (profile, verification, notifications)
    if (!emailVerified) permissions = [];
    const freelancerApproved = u.freelancerProfile?.approvalStatus === 'APPROVED';
    if (u.userType === 'FREELANCER' && !freelancerApproved) {
      permissions = permissions.filter((p) => !UNAPPROVED_FREELANCER_DENY.includes(p as PermissionKey));
    }

    const actor: Actor = {
      sessionId: session.id,
      userId: u.id,
      publicId: u.publicId,
      orgId: u.organizationId,
      email: u.email,
      fullName: u.fullName,
      avatarUrl: u.avatarUrl,
      userType: u.userType,
      status: u.status,
      emailVerified,
      roles: u.roles.map((r) => r.role.key),
      permissions,
      clientIds: u.clientContacts.filter((c) => !c.client.deletedAt).map((c) => c.clientId),
      freelancerId: u.freelancerProfile?.id ?? null,
      freelancerApproved,
    };

    // Sliding expiry, throttled to avoid a write per request
    if (Date.now() - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
      await this.prisma.session
        .update({ where: { id: session.id }, data: { lastSeenAt: new Date(), expiresAt: new Date(Date.now() + this.ttlMs()) } })
        .catch((e) => this.logger.warn(`session touch failed: ${e.message}`));
    }
    await this.redis.client.set(this.cacheKey(hash), JSON.stringify(actor), 'EX', CACHE_TTL).catch(() => undefined);
    return actor;
  }

  async revoke(sessionId: number, reason = 'logout') {
    const s = await this.prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date(), revokedReason: reason } });
    await this.redis.client.del(this.cacheKey(s.tokenHash)).catch(() => undefined);
  }

  /** Revoke all sessions for a user (optionally keeping one), e.g. after password reset. */
  async revokeAllForUser(userId: number, reason: string, exceptSessionId?: number) {
    const sessions = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
      select: { id: true, tokenHash: true },
    });
    if (!sessions.length) return 0;
    await this.prisma.session.updateMany({ where: { id: { in: sessions.map((s) => s.id) } }, data: { revokedAt: new Date(), revokedReason: reason } });
    await this.redis.client.del(...sessions.map((s) => this.cacheKey(s.tokenHash))).catch(() => undefined);
    return sessions.length;
  }

  /** Drop cached actors so permission/role/status changes apply immediately. */
  async invalidateUserCache(userId: number) {
    const sessions = await this.prisma.session.findMany({ where: { userId, revokedAt: null }, select: { tokenHash: true } });
    if (sessions.length) await this.redis.client.del(...sessions.map((s) => this.cacheKey(s.tokenHash))).catch(() => undefined);
  }
}
