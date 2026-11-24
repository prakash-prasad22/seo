import { Injectable } from '@nestjs/common';
import { env } from '../../../config/env';
import { hmacSha256Hex, safeEqual } from '../../../common/crypto.util';
import { NotConfigured } from '../../../common/errors';
import { providerFetch } from './http';

export interface StripeCheckoutSession { id: string; url: string; payment_status: string; payment_intent: string | null; amount_total: number; currency: string; metadata: Record<string, string> }
export interface StripeRefund { id: string; amount: number; currency: string; status: string; payment_intent: string }

/** Encode nested objects as Stripe form params (a[b][c]=v). */
function form(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) return [];
    if (typeof v === 'object') return form(v as Record<string, unknown>, key);
    return [`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`];
  });
}

/**
 * Stripe adapter for international payments (REST, no SDK).
 * Payment success is ONLY recorded from verified webhooks (checkout.session.completed).
 */
@Injectable()
export class StripeProvider {
  private readonly base = 'https://api.stripe.com/v1';
  static readonly TOLERANCE_SECONDS = 300;

  get configured() {
    return !!env.STRIPE_SECRET_KEY;
  }
  get webhookConfigured() {
    return !!env.STRIPE_WEBHOOK_SECRET;
  }

  private headers(idempotencyKey?: string) {
    if (!env.STRIPE_SECRET_KEY) throw NotConfigured('Stripe');
    return {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    };
  }

  createCheckoutSession(input: {
    amountMinor: number;
    currency: string;
    description: string;
    customerEmail?: string;
    successUrl: string;
    cancelUrl: string;
    metadata: Record<string, string>;
    idempotencyKey: string;
  }) {
    const body = form({
      mode: 'payment',
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      customer_email: input.customerEmail,
      client_reference_id: input.metadata.paymentOrderId,
      metadata: input.metadata,
      payment_intent_data: { metadata: input.metadata },
      line_items: { 0: { quantity: 1, price_data: { currency: input.currency.toLowerCase(), unit_amount: input.amountMinor, product_data: { name: input.description } } } },
    }).join('&');
    // Idempotency key makes retries safe
    return providerFetch<StripeCheckoutSession>('stripe', `${this.base}/checkout/sessions`, { method: 'POST', headers: this.headers(input.idempotencyKey), body, retry: true });
  }

  retrieveSession(id: string) {
    return providerFetch<StripeCheckoutSession>('stripe', `${this.base}/checkout/sessions/${encodeURIComponent(id)}`, { method: 'GET', headers: this.headers(), retry: true });
  }

  refund(paymentIntentId: string, amountMinor: number, idempotencyKey: string, metadata: Record<string, string>) {
    const body = form({ payment_intent: paymentIntentId, amount: amountMinor, metadata }).join('&');
    return providerFetch<StripeRefund>('stripe', `${this.base}/refunds`, { method: 'POST', headers: this.headers(idempotencyKey), body, retry: true });
  }

  /**
   * Verify `Stripe-Signature: t=<ts>,v1=<sig>` where sig = HMAC_SHA256(`${t}.${rawBody}`, secret).
   * Rejects stale timestamps to prevent replay.
   */
  verifyWebhook(rawBody: Buffer, header: string | undefined, nowSeconds = Math.floor(Date.now() / 1000)) {
    if (!env.STRIPE_WEBHOOK_SECRET) throw NotConfigured('Stripe webhooks');
    return verifyStripeSignature(env.STRIPE_WEBHOOK_SECRET, rawBody, header, nowSeconds);
  }
}

export function verifyStripeSignature(secret: string, rawBody: Buffer, header: string | undefined, nowSeconds: number) {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const [k, ...v] = p.split('=');
      return [k.trim(), v.join('=')];
    }),
  ) as Record<string, string>;
  const t = Number(parts.t);
  if (!t || Math.abs(nowSeconds - t) > StripeProvider.TOLERANCE_SECONDS) return false;
  const expected = hmacSha256Hex(secret, Buffer.concat([Buffer.from(`${t}.`), rawBody]));
  const signatures = header
    .split(',')
    .filter((p) => p.trim().startsWith('v1='))
    .map((p) => p.trim().slice(3));
  return signatures.some((s) => safeEqual(s, expected));
}
