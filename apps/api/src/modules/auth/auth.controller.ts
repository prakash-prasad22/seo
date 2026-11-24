import { Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerClientSchema,
  registerFreelancerSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  type LoginInput,
  type RegisterClientInput,
  type RegisterFreelancerInput,
} from '@tsr/shared';
import type { CookieOptions, Response } from 'express';
import { env, isProd } from '../../config/env';
import { Actor, AuthedRequest, CurrentActor, Public } from '../../common/auth/actor';
import { CSRF_COOKIE, SESSION_COOKIE, signCsrf, validCsrf } from '../../common/auth/guards';
import { randomToken } from '../../common/crypto.util';
import { ApiZodBody, ZBody, z } from '../../common/zod';
import { AuthService } from './auth.service';

const baseCookie = (): CookieOptions => ({
  secure: isProd,
  sameSite: 'lax',
  path: '/',
  domain: env.COOKIE_DOMAIN,
});

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(160).optional(),
  phone: z.string().trim().max(32).nullable().optional(),
});

@ApiTags('Auth')
@Controller({ path: 'auth', version: '1' })
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  private setCsrf(res: Response, existing?: string) {
    const token = existing && validCsrf(existing) ? existing : signCsrf(randomToken(18));
    res.cookie(CSRF_COOKIE, token, { ...baseCookie(), httpOnly: false, maxAge: 7 * 24 * 3600 * 1000 });
    return token;
  }

  /** Issues the double-submit CSRF cookie. Call once before the first mutating request. */
  @Public()
  @Get('csrf')
  csrf(@Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    return { csrfToken: this.setCsrf(res, req.cookies?.[CSRF_COOKIE]) };
  }

  /** Current session user, or { user: null } when signed out. */
  @Public()
  @Get('me')
  me(@CurrentActor() actor?: Actor) {
    return { user: actor ? this.auth.toSessionUser(actor) : null };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  @ApiZodBody(registerClientSchema)
  register(@ZBody(registerClientSchema) body: RegisterClientInput) {
    return this.auth.registerClient(body);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register/freelancer')
  @ApiZodBody(registerFreelancerSchema)
  registerFreelancer(@ZBody(registerFreelancerSchema) body: RegisterFreelancerInput) {
    return this.auth.registerFreelancer(body);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  @ApiZodBody(loginSchema)
  async login(@ZBody(loginSchema) body: LoginInput, @Req() req: AuthedRequest, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(body.email, body.password, req.ip, req.headers['user-agent']);
    res.cookie(SESSION_COOKIE, result.token, { ...baseCookie(), httpOnly: true, expires: result.expiresAt });
    // Rotate CSRF token on privilege change
    const csrfToken = this.setCsrf(res);
    return { user: result.user, csrfToken };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@CurrentActor() actor: Actor, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(actor);
    res.clearCookie(SESSION_COOKIE, { ...baseCookie(), httpOnly: true });
    return { ok: true };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('verify-email')
  @HttpCode(200)
  @ApiZodBody(verifyEmailSchema)
  verify(@ZBody(verifyEmailSchema) body: { token: string }) {
    return this.auth.verifyEmail(body.token);
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('resend-verification')
  @HttpCode(200)
  resend(@CurrentActor() actor: Actor) {
    return this.auth.resendVerification(actor);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(200)
  @ApiZodBody(forgotPasswordSchema)
  forgot(@ZBody(forgotPasswordSchema) body: { email: string }, @Req() req: AuthedRequest) {
    return this.auth.forgotPassword(body.email, req.ip);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('reset-password')
  @HttpCode(200)
  @ApiZodBody(resetPasswordSchema)
  reset(@ZBody(resetPasswordSchema) body: { token: string; password: string }) {
    return this.auth.resetPassword(body.token, body.password);
  }

  @Post('change-password')
  @HttpCode(200)
  @ApiZodBody(changePasswordSchema)
  change(@CurrentActor() actor: Actor, @ZBody(changePasswordSchema) body: { currentPassword: string; newPassword: string }) {
    return this.auth.changePassword(actor, body.currentPassword, body.newPassword);
  }

  @Patch('profile')
  @ApiZodBody(profileSchema)
  profile(@CurrentActor() actor: Actor, @ZBody(profileSchema) body: z.infer<typeof profileSchema>) {
    return this.auth.updateProfile(actor, body);
  }

  @Get('sessions')
  sessions(@CurrentActor() actor: Actor) {
    return this.auth.listSessions(actor);
  }

  @Delete('sessions/:id')
  revoke(@CurrentActor() actor: Actor, @Param('id') id: string) {
    return this.auth.revokeSession(actor, id);
  }

  @Post('sessions/revoke-others')
  @HttpCode(200)
  revokeOthers(@CurrentActor() actor: Actor) {
    return this.auth.revokeOthers(actor);
  }
}

@Module({ controllers: [AuthController], providers: [AuthService], exports: [AuthService] })
export class AuthModule {}
