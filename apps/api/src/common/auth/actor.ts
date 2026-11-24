import { applyDecorators, createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { ApiCookieAuth, ApiExtension } from '@nestjs/swagger';
import type { PermissionKey } from '@tsr/shared';
import type { Request } from 'express';

/** The authenticated principal attached to each request by the AuthGuard. */
export interface Actor {
  sessionId: number;
  userId: number;
  publicId: string;
  orgId: number;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  userType: 'STAFF' | 'CLIENT' | 'FREELANCER';
  status: string;
  emailVerified: boolean;
  roles: string[];
  permissions: string[];
  /** Client records this user is a contact of (CLIENT users) */
  clientIds: number[];
  /** Freelancer profile id (FREELANCER users) */
  freelancerId: number | null;
  freelancerApproved: boolean;
}

export type AuthedRequest = Request & { actor?: Actor; id?: string; rawBody?: Buffer };

export const can = (actor: Actor | undefined, ...perms: PermissionKey[]) =>
  !!actor && perms.some((p) => actor.permissions.includes(p));

export const IS_PUBLIC = 'isPublic';
export const PERMS = 'permissions';
export const SKIP_CSRF = 'skipCsrf';

/** Route is reachable without a session (actor still resolved when present). */
export const Public = () => applyDecorators(SetMetadata(IS_PUBLIC, true), ApiExtension('x-auth', 'public'));
/** Requires ANY of the listed permissions. Ownership is enforced in services. */
export const Perms = (...perms: PermissionKey[]) =>
  applyDecorators(SetMetadata(PERMS, perms), ApiExtension('x-permissions', perms), ApiCookieAuth('tsr_session'));
/** Disable CSRF validation (only for server-to-server endpoints like webhooks). */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF, true);

export const CurrentActor = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  return ctx.switchToHttp().getRequest<AuthedRequest>().actor;
});
