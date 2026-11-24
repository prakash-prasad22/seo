import { Injectable } from '@nestjs/common';
import type { RegisterClientInput, RegisterFreelancerInput, SessionUser } from '@tsr/shared';
import { env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import type { Actor } from '../../common/auth/actor';
import { SessionService } from '../../common/auth/session.service';
import { randomToken, sha256 } from '../../common/crypto.util';
import { AppError, BadRequest, NotFound, TooMany, Unauthorized } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { HttpStatus } from '@nestjs/common';
import { EmailService } from '../email/email.service';
import { templates } from '../email/templates';
import { NotificationsService } from '../notifications/notifications.service';
import { burnTime, hashPassword, verifyPassword } from './password';

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;
const slugify = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly email: EmailService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  private async defaultOrgId() {
    const org = await this.prisma.organization.findFirstOrThrow({ orderBy: { id: 'asc' }, select: { id: true } });
    return org.id;
  }

  toSessionUser(a: Actor): SessionUser {
    return {
      id: a.publicId,
      email: a.email,
      fullName: a.fullName,
      userType: a.userType,
      status: a.status,
      emailVerified: a.emailVerified,
      avatarUrl: a.avatarUrl,
      roles: a.roles,
      permissions: a.permissions,
    };
  }

  /**
   * Registration is enumeration-safe: an existing email returns the same
   * response and the owner receives a notice instead of a new account.
   */
  private async handleExisting(email: string) {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      await this.email.send(
        email,
        'register-existing',
        templates.notification('Someone tried to register with your email', 'If this was you, sign in or reset your password instead.', `${env.APP_URL}/login`),
      );
      return true;
    }
    return false;
  }

  async registerClient(input: RegisterClientInput) {
    if (await this.handleExisting(input.email)) return { ok: true };
    const orgId = await this.defaultOrgId();
    const role = await this.prisma.role.findUniqueOrThrow({ where: { key: 'CLIENT' } });
    const passwordHash = await hashPassword(input.password);
    const user = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          organizationId: orgId,
          email: input.email,
          fullName: input.fullName,
          phone: input.phone || null,
          passwordHash,
          userType: 'CLIENT',
          roles: { create: { roleId: role.id } },
        },
      });
      const client = await tx.client.create({
        data: {
          organizationId: orgId,
          companyName: input.companyName,
          website: input.website || null,
          email: input.email,
          phone: input.phone || null,
          countryCode: input.countryCode,
          currencyCode: input.countryCode === 'IN' ? 'INR' : 'USD',
          status: 'PROSPECT',
        },
      });
      await tx.clientContact.create({
        data: { clientId: client.id, userId: user.id, fullName: input.fullName, email: input.email, phone: input.phone || null, isPrimary: true },
      });
      return user;
    });
    await this.sendVerification(user.id, user.email, user.fullName);
    await this.audit.log(null, 'auth.register', 'user', user.publicId, { userType: 'CLIENT' });
    return { ok: true };
  }

  async registerFreelancer(input: RegisterFreelancerInput) {
    if (await this.handleExisting(input.email)) return { ok: true };
    const orgId = await this.defaultOrgId();
    const role = await this.prisma.role.findUniqueOrThrow({ where: { key: 'FREELANCER' } });
    const passwordHash = await hashPassword(input.password);
    const skillNames = [...new Set(input.skills.map((s) => s.trim()).filter(Boolean))].slice(0, 20);

    const user = await this.prisma.$transaction(async (tx) => {
      const skills = await Promise.all(
        skillNames.map((name) => tx.skill.upsert({ where: { slug: slugify(name) }, update: {}, create: { name: name.slice(0, 100), slug: slugify(name) } })),
      );
      return tx.user.create({
        data: {
          organizationId: orgId,
          email: input.email,
          fullName: input.fullName,
          phone: input.phone || null,
          passwordHash,
          userType: 'FREELANCER',
          roles: { create: { roleId: role.id } },
          freelancerProfile: {
            create: {
              headline: input.headline || null,
              introduction: input.introduction,
              country: input.country,
              city: input.city || null,
              experienceYears: input.experienceYears,
              availability: input.availability,
              expectedRate: input.expectedRate ?? null,
              rateUnit: input.rateUnit,
              currencyCode: input.currencyCode,
              portfolioUrl: input.portfolioUrl || null,
              skills: { create: skills.map((s) => ({ skillId: s.id })) },
            },
          },
        },
      });
    });
    await this.sendVerification(user.id, user.email, user.fullName);
    await this.audit.log(null, 'auth.register', 'user', user.publicId, { userType: 'FREELANCER' });
    const reviewers = await this.notifications.staffWith(orgId, ['freelancer.manage']);
    await this.notifications.notify({
      userIds: reviewers,
      type: 'freelancer.registered',
      title: `New freelancer application: ${user.fullName}`,
      link: '/admin/freelancers?status=PENDING',
      email: false,
    });
    return { ok: true };
  }

  async sendVerification(userId: number, email: string, name: string) {
    const token = randomToken(32);
    await this.prisma.emailVerificationToken.create({
      data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 24 * 3600 * 1000) },
    });
    await this.email.send(email, 'verify-email', templates.verifyEmail(name, `${env.APP_URL}/verify-email?token=${token}`), { type: 'user', id: userId });
  }

  async resendVerification(actor: Actor) {
    if (actor.emailVerified) return { ok: true };
    const recent = await this.prisma.emailVerificationToken.count({
      where: { userId: actor.userId, createdAt: { gt: new Date(Date.now() - 10 * 60 * 1000) } },
    });
    if (recent >= 3) throw TooMany('Please wait a few minutes before requesting another email');
    await this.sendVerification(actor.userId, actor.email, actor.fullName);
    return { ok: true };
  }

  async verifyEmail(token: string) {
    const record = await this.prisma.emailVerificationToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (!record || record.usedAt || record.expiresAt < new Date()) throw BadRequest('This verification link is invalid or has expired');
    await this.prisma.$transaction([
      this.prisma.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.user.update({ where: { id: record.userId }, data: { emailVerifiedAt: new Date(), status: 'ACTIVE' } }),
    ]);
    await this.sessions.invalidateUserCache(record.userId);
    await this.audit.log(null, 'auth.email_verified', 'user', record.userId);
    return { ok: true };
  }

  async login(email: string, password: string, ip?: string, userAgent?: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    const fail = async (reason: string) => {
      await this.prisma.loginAttempt.create({ data: { email, ipAddress: ip?.slice(0, 45), success: false, reason } });
      throw Unauthorized('Invalid email or password');
    };

    // IP-level brute force guard across accounts
    const ipFailures = ip
      ? await this.prisma.loginAttempt.count({ where: { ipAddress: ip, success: false, createdAt: { gt: new Date(Date.now() - 15 * 60 * 1000) } } })
      : 0;
    if (ipFailures > 30) throw TooMany('Too many failed sign-in attempts from this network. Try again later.');

    if (!user || user.deletedAt) {
      await burnTime(password);
      return fail('unknown_user');
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(HttpStatus.LOCKED, 'ACCOUNT_LOCKED', `Too many failed attempts. Try again after ${LOCK_MINUTES} minutes or reset your password.`);
    }
    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      const failed = user.failedLoginCount + 1;
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: failed >= MAX_FAILED ? 0 : failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : undefined },
      });
      return fail('bad_password');
    }
    if (user.status === 'SUSPENDED' || user.status === 'DISABLED') {
      await this.prisma.loginAttempt.create({ data: { email, ipAddress: ip?.slice(0, 45), success: false, reason: 'inactive' } });
      throw new AppError(HttpStatus.FORBIDDEN, 'ACCOUNT_INACTIVE', 'This account is not active. Contact support.');
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() } });
    await this.prisma.loginAttempt.create({ data: { email, ipAddress: ip?.slice(0, 45), success: true } });
    const created = await this.sessions.create(user.id, ip, userAgent);
    const actor = await this.sessions.resolve(created.token);
    if (!actor) throw Unauthorized();
    await this.audit.log(actor, 'auth.login', 'session', created.session.publicId);
    return { token: created.token, expiresAt: created.expiresAt, user: this.toSessionUser(actor) };
  }

  async logout(actor: Actor) {
    await this.sessions.revoke(actor.sessionId, 'logout');
    await this.audit.log(actor, 'auth.logout', 'session', actor.sessionId);
  }

  /** Always succeeds to prevent account enumeration. */
  async forgotPassword(email: string, ip?: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || user.deletedAt || user.status === 'DISABLED') return { ok: true };
    const recent = await this.prisma.passwordResetToken.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 15 * 60 * 1000) } } });
    if (recent >= 3) return { ok: true };
    const token = randomToken(32);
    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600 * 1000), ipAddress: ip?.slice(0, 45) },
    });
    await this.email.send(user.email, 'reset-password', templates.resetPassword(user.fullName, `${env.APP_URL}/reset-password?token=${token}`), { type: 'user', id: user.id });
    await this.audit.log(null, 'auth.password_reset_requested', 'user', user.publicId);
    return { ok: true };
  }

  async resetPassword(token: string, password: string) {
    const record = await this.prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
    if (!record || record.usedAt || record.expiresAt < new Date()) throw BadRequest('This reset link is invalid or has expired');
    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      this.prisma.passwordResetToken.updateMany({ where: { userId: record.userId, usedAt: null }, data: { usedAt: new Date() } }),
      // A successful reset proves mailbox ownership
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, failedLoginCount: 0, lockedUntil: null, emailVerifiedAt: record.user.emailVerifiedAt ?? new Date(), status: record.user.status === 'PENDING_VERIFICATION' ? 'ACTIVE' : undefined },
      }),
    ]);
    await this.sessions.revokeAllForUser(record.userId, 'password_reset');
    await this.email.send(record.user.email, 'password-changed', templates.passwordChanged(record.user.fullName));
    await this.audit.log(null, 'auth.password_reset', 'user', record.user.publicId);
    return { ok: true };
  }

  async changePassword(actor: Actor, current: string, next: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (!(await verifyPassword(user.passwordHash, current))) throw BadRequest('Current password is incorrect');
    await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
    const revoked = await this.sessions.revokeAllForUser(user.id, 'password_changed', actor.sessionId);
    await this.email.send(user.email, 'password-changed', templates.passwordChanged(user.fullName));
    await this.audit.log(actor, 'auth.password_changed', 'user', user.publicId, { revokedSessions: revoked });
    return { ok: true };
  }

  async listSessions(actor: Actor) {
    const sessions = await this.prisma.session.findMany({
      where: { userId: actor.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastSeenAt: 'desc' },
      select: { id: true, publicId: true, ipAddress: true, userAgent: true, createdAt: true, lastSeenAt: true, expiresAt: true },
    });
    return sessions.map(({ id, ...s }) => ({ ...s, current: id === actor.sessionId }));
  }

  async revokeSession(actor: Actor, publicId: string) {
    const s = await this.prisma.session.findFirst({ where: { publicId, userId: actor.userId, revokedAt: null } });
    if (!s) throw NotFound('Session');
    await this.sessions.revoke(s.id, 'user_revoked');
    await this.audit.log(actor, 'auth.session_revoked', 'session', publicId);
    return { ok: true };
  }

  async revokeOthers(actor: Actor) {
    const n = await this.sessions.revokeAllForUser(actor.userId, 'user_revoked_others', actor.sessionId);
    await this.audit.log(actor, 'auth.sessions_revoked', 'user', actor.publicId, { count: n });
    return { revoked: n };
  }

  async updateProfile(actor: Actor, data: { fullName?: string; phone?: string | null }) {
    await this.prisma.user.update({ where: { id: actor.userId }, data });
    await this.sessions.invalidateUserCache(actor.userId);
    await this.audit.log(actor, 'user.profile_updated', 'user', actor.publicId, data);
    return { ok: true };
  }
}
