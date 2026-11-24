import { Controller, Get, Injectable, Module, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Prisma } from '@tsr/db';
import { emailSchema, PERMISSIONS, ROLES, STAFF_ROLES, ROLE_PERMISSIONS } from '@tsr/shared';
import { env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import { Actor, can, CurrentActor, Perms } from '../../common/auth/actor';
import { SessionService } from '../../common/auth/session.service';
import { randomToken, sha256 } from '../../common/crypto.util';
import { BadRequest, Conflict, Forbidden, NotFound } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { hashPassword } from '../auth/password';
import { EmailService } from '../email/email.service';
import { templates } from '../email/templates';

const roleKeys = Object.keys(ROLES) as [keyof typeof ROLES, ...(keyof typeof ROLES)[]];
const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: emailSchema,
  phone: z.string().trim().max(32).optional(),
  roles: z.array(z.enum(roleKeys)).min(1).max(5),
});
const updateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().max(32).nullable().optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DISABLED']).optional(),
});
const rolesSchema = z.object({ roles: z.array(z.enum(roleKeys)).min(1).max(5) });
const listSchema = listQuery({ userType: z.enum(['STAFF', 'CLIENT', 'FREELANCER']).optional(), status: z.string().max(30).optional() });

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly sessions: SessionService,
    private readonly email: EmailService,
  ) {}

  private assertRoleChange(actor: Actor, roles: string[]) {
    const privileged = roles.some((r) => r === 'SUPER_ADMIN' || r === 'ADMIN');
    if (privileged && !actor.roles.includes('SUPER_ADMIN')) throw Forbidden('Only a Super Admin can grant Admin or Super Admin roles');
    if (roles.some((r) => r === 'CLIENT' || r === 'FREELANCER')) throw BadRequest('Portal roles are assigned through client/freelancer onboarding');
  }

  async list(actor: Actor, q: z.infer<typeof listSchema>) {
    const where: Prisma.UserWhereInput = {
      organizationId: actor.orgId,
      deletedAt: null,
      ...(q.userType ? { userType: q.userType } : {}),
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.search ? { OR: [{ fullName: { contains: q.search } }, { email: { contains: q.search } }] } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: q.order },
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: { publicId: true, fullName: true, email: true, phone: true, userType: true, status: true, emailVerifiedAt: true, lastLoginAt: true, createdAt: true, roles: { select: { role: { select: { key: true, name: true } } } } },
      }),
      this.prisma.user.count({ where }),
    ]);
    return paginated(data.map((u) => ({ ...u, roles: u.roles.map((r) => r.role) })), total, q);
  }

  /** Staff options for assignee dropdowns. */
  async staffOptions(actor: Actor) {
    return this.prisma.user.findMany({
      where: { organizationId: actor.orgId, userType: 'STAFF', status: 'ACTIVE', deletedAt: null },
      orderBy: { fullName: 'asc' },
      select: { publicId: true, fullName: true, email: true },
    });
  }

  async createStaff(actor: Actor, dto: z.infer<typeof createStaffSchema>) {
    this.assertRoleChange(actor, dto.roles);
    if (await this.prisma.user.findUnique({ where: { email: dto.email } })) throw Conflict('A user with this email already exists');
    const roles = await this.prisma.role.findMany({ where: { key: { in: dto.roles } } });
    const user = await this.prisma.user.create({
      data: {
        organizationId: actor.orgId,
        email: dto.email,
        fullName: dto.fullName,
        phone: dto.phone,
        userType: 'STAFF',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
        passwordHash: await hashPassword(randomToken(24)),
        roles: { create: roles.map((r) => ({ roleId: r.id, assignedById: actor.userId })) },
      },
    });
    const token = randomToken(32);
    await this.prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000) } });
    await this.email.send(user.email, 'staff-invite', templates.notification('You have been invited to The SEO Rush admin', 'Set your password to activate your account. This link is valid for 7 days.', `${env.APP_URL}/reset-password?token=${token}`));
    await this.audit.log(actor, 'user.create', 'user', user.publicId, { roles: dto.roles });
    return { id: user.publicId };
  }

  async update(actor: Actor, publicId: string, dto: z.infer<typeof updateUserSchema>) {
    const user = await this.prisma.user.findFirst({ where: { publicId, organizationId: actor.orgId, deletedAt: null }, include: { roles: { include: { role: true } } } });
    if (!user) throw NotFound('User');
    if (user.id === actor.userId && dto.status && dto.status !== 'ACTIVE') throw BadRequest('You cannot suspend your own account');
    if (user.roles.some((r) => r.role.key === 'SUPER_ADMIN') && !actor.roles.includes('SUPER_ADMIN')) throw Forbidden('Only a Super Admin can modify a Super Admin');
    await this.prisma.user.update({ where: { id: user.id }, data: dto });
    if (dto.status && dto.status !== 'ACTIVE') await this.sessions.revokeAllForUser(user.id, `status_${dto.status.toLowerCase()}`);
    else await this.sessions.invalidateUserCache(user.id);
    await this.audit.log(actor, 'user.update', 'user', publicId, dto);
    return { ok: true };
  }

  async setRoles(actor: Actor, publicId: string, roleKeys: string[]) {
    if (!can(actor, 'role.manage')) throw Forbidden();
    this.assertRoleChange(actor, roleKeys);
    const user = await this.prisma.user.findFirst({ where: { publicId, organizationId: actor.orgId, userType: 'STAFF', deletedAt: null }, include: { roles: { include: { role: true } } } });
    if (!user) throw NotFound('Staff user');
    if (user.id === actor.userId && !roleKeys.includes('SUPER_ADMIN') && actor.roles.includes('SUPER_ADMIN')) {
      const otherSupers = await this.prisma.userRole.count({ where: { role: { key: 'SUPER_ADMIN' }, userId: { not: user.id } } });
      if (!otherSupers) throw BadRequest('Cannot remove the last Super Admin');
    }
    const roles = await this.prisma.role.findMany({ where: { key: { in: roleKeys } } });
    await this.prisma.$transaction([
      this.prisma.userRole.deleteMany({ where: { userId: user.id } }),
      this.prisma.userRole.createMany({ data: roles.map((r) => ({ userId: user.id, roleId: r.id, assignedById: actor.userId })) }),
    ]);
    await this.sessions.invalidateUserCache(user.id);
    await this.audit.log(actor, 'user.roles_changed', 'user', publicId, { from: user.roles.map((r) => r.role.key), to: roleKeys });
    return { ok: true };
  }

  async roles() {
    const roles = await this.prisma.role.findMany({ include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } }, orderBy: { id: 'asc' } });
    return {
      roles: roles.map((r) => ({ key: r.key, name: r.name, users: r._count.users, permissions: r.permissions.map((p) => p.permission.key) })),
      permissions: Object.entries(PERMISSIONS).map(([key, description]) => ({ key, description, module: key.split('.')[0] })),
      staffRoles: STAFF_ROLES,
      defaults: ROLE_PERMISSIONS,
    };
  }
}

@ApiTags('Admin · Users & roles')
@Controller({ path: 'admin/users', version: '1' })
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get() @Perms('user.read')
  list(@CurrentActor() a: Actor, @ZQuery(listSchema) q: z.infer<typeof listSchema>) { return this.users.list(a, q); }

  @Get('staff-options') @Perms('dashboard.view')
  staff(@CurrentActor() a: Actor) { return this.users.staffOptions(a); }

  @Get('roles') @Perms('user.read')
  roles() { return this.users.roles(); }

  @Post() @Perms('user.manage') @ApiZodBody(createStaffSchema)
  create(@CurrentActor() a: Actor, @ZBody(createStaffSchema) dto: z.infer<typeof createStaffSchema>) { return this.users.createStaff(a, dto); }

  @Patch(':id') @Perms('user.manage') @ApiZodBody(updateUserSchema)
  update(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(updateUserSchema) dto: z.infer<typeof updateUserSchema>) { return this.users.update(a, id, dto); }

  @Put(':id/roles') @Perms('role.manage') @ApiZodBody(rolesSchema)
  setRoles(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(rolesSchema) dto: { roles: string[] }) { return this.users.setRoles(a, id, dto.roles); }
}

@Module({ controllers: [UsersController], providers: [UsersService] })
export class UsersModule {}
