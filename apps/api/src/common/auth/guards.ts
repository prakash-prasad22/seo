import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { allowedOrigins, isProd } from '../../config/env';
import { safeEqual, hmacSha256Hex } from '../crypto.util';
import { AppError, Forbidden, Unauthorized } from '../errors';
import { requestContext } from '../request-context';
import { AuthedRequest, IS_PUBLIC, PERMS, SKIP_CSRF } from './actor';
import { SessionService } from './session.service';
import { env } from '../../config/env';
import { HttpStatus } from '@nestjs/common';

export const SESSION_COOKIE = 'tsr_session';
export const CSRF_COOKIE = 'tsr_csrf';
export const CSRF_HEADER = 'x-csrf-token';

/** CSRF token = nonce.signature — signature prevents arbitrary attacker-chosen values. */
export function signCsrf(nonce: string) {
  return `${nonce}.${hmacSha256Hex(env.SESSION_SECRET, `csrf:${nonce}`).slice(0, 32)}`;
}
export function validCsrf(token: string) {
  const [nonce, sig] = token.split('.');
  if (!nonce || !sig) return false;
  return safeEqual(signCsrf(nonce), token);
}

/** Resolves the session cookie into req.actor; rejects non-public routes without a session. */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = req.cookies?.[SESSION_COOKIE] as string | undefined;
    if (token) {
      const actor = await this.sessions.resolve(token);
      if (actor) {
        req.actor = actor;
        const store = requestContext.getStore();
        if (store) store.actorId = actor.userId;
      }
    }
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    if (!isPublic && !req.actor) throw Unauthorized();
    return true;
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF protection for cookie-authenticated, state-changing requests:
 *  1. Origin / Referer must match an allowed origin when present (required in production)
 *  2. Double-submit: X-CSRF-Token header must equal the signed tsr_csrf cookie
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (SAFE_METHODS.has(req.method)) return true;
    if (this.reflector.getAllAndOverride<boolean>(SKIP_CSRF, [context.getHandler(), context.getClass()])) return true;

    const origin = (req.headers.origin as string | undefined) ?? refererOrigin(req.headers.referer);
    if (origin) {
      if (!allowedOrigins.includes(origin)) throw new AppError(HttpStatus.FORBIDDEN, 'CSRF_ORIGIN', 'Cross-origin request rejected');
    } else if (isProd) {
      throw new AppError(HttpStatus.FORBIDDEN, 'CSRF_ORIGIN', 'Missing Origin header');
    }

    const header = req.headers[CSRF_HEADER];
    const cookie = req.cookies?.[CSRF_COOKIE] as string | undefined;
    if (typeof header !== 'string' || !cookie || !safeEqual(header, cookie) || !validCsrf(cookie)) {
      throw new AppError(HttpStatus.FORBIDDEN, 'CSRF_TOKEN', 'Invalid or missing CSRF token. Refresh the page and try again.');
    }
    return true;
  }
}

function refererOrigin(ref?: string) {
  if (!ref) return undefined;
  try {
    return new URL(ref).origin;
  } catch {
    return undefined;
  }
}

/** Enforces @Perms(...) (any-of). Fine-grained ownership is enforced in services. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext) {
    const required = this.reflector.getAllAndOverride<string[]>(PERMS, [context.getHandler(), context.getClass()]);
    if (!required?.length) return true;
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (!req.actor) throw Unauthorized();
    if (!required.some((p) => req.actor!.permissions.includes(p))) {
      if (!req.actor.emailVerified) throw Forbidden('Please verify your email address to continue');
      throw Forbidden();
    }
    return true;
  }
}
