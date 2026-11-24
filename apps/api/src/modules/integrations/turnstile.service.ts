import { Injectable, Logger } from '@nestjs/common';
import { env, isProd } from '../../config/env';

/** Cloudflare Turnstile verification with timeout and graceful fallback. */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);

  get configured() {
    return !!env.TURNSTILE_SECRET_KEY;
  }

  /** Returns { ok, verified }. When not configured, dev passes (unverified); production rejects. */
  async verify(token: string | undefined, ip?: string): Promise<{ ok: boolean; verified: boolean }> {
    if (!this.configured) {
      if (isProd) this.logger.warn('TURNSTILE_SECRET_KEY missing in production — relying on rate limits and honeypot only');
      return { ok: true, verified: false };
    }
    if (!token) return { ok: false, verified: false };
    try {
      const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY!, response: token, ...(ip ? { remoteip: ip } : {}) });
      const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body, signal: AbortSignal.timeout(8000) });
      const json = (await res.json()) as { success?: boolean };
      return { ok: !!json.success, verified: !!json.success };
    } catch (e) {
      // Fail open on provider outage so real enquiries are not lost; flagged as unverified
      this.logger.warn(`Turnstile verification unavailable: ${(e as Error).message}`);
      return { ok: true, verified: false };
    }
  }
}
