import { Injectable } from '@nestjs/common';
import { env } from '../../../config/env';
import { hmacSha256Hex, safeEqual } from '../../../common/crypto.util';
import { NotConfigured } from '../../../common/errors';
import { providerFetch } from './http';

export interface RazorpayOrder { id: string; amount: number; currency: string; status: string; receipt?: string }
export interface RazorpayPayment { id: string; order_id: string; amount: number; currency: string; status: string; method?: string; error_description?: string; notes?: Record<string, string> }
export interface RazorpayRefund { id: string; payment_id: string; amount: number; currency: string; status: string }

/**
 * Razorpay adapter (REST, no SDK). Docs: https://razorpay.com/docs/api/
 * All secrets come from env; nothing is exposed to the browser except the key id.
 */
@Injectable()
export class RazorpayProvider {
  private readonly base = 'https://api.razorpay.com/v1';

  get configured() {
    return !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
  }
  get webhookConfigured() {
    return !!env.RAZORPAY_WEBHOOK_SECRET;
  }
  get keyId() {
    return env.RAZORPAY_KEY_ID;
  }

  private auth() {
    if (!this.configured) throw NotConfigured('Razorpay');
    return `Basic ${Buffer.from(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`).toString('base64')}`;
  }

  createOrder(input: { amountMinor: number; currency: string; receipt: string; notes: Record<string, string> }) {
    return providerFetch<RazorpayOrder>('razorpay', `${this.base}/orders`, {
      method: 'POST',
      headers: { Authorization: this.auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: input.amountMinor, currency: input.currency, receipt: input.receipt.slice(0, 40), notes: input.notes, payment_capture: 1 }),
    });
  }

  fetchPayment(paymentId: string) {
    return providerFetch<RazorpayPayment>('razorpay', `${this.base}/payments/${encodeURIComponent(paymentId)}`, { method: 'GET', headers: { Authorization: this.auth() }, retry: true });
  }

  fetchOrderPayments(orderId: string) {
    return providerFetch<{ items: RazorpayPayment[] }>('razorpay', `${this.base}/orders/${encodeURIComponent(orderId)}/payments`, { method: 'GET', headers: { Authorization: this.auth() }, retry: true });
  }

  refund(paymentId: string, amountMinor: number, notes: Record<string, string>) {
    return providerFetch<RazorpayRefund>('razorpay', `${this.base}/payments/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      headers: { Authorization: this.auth(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: amountMinor, notes }),
    });
  }

  /** Checkout handler signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string) {
    if (!env.RAZORPAY_KEY_SECRET) throw NotConfigured('Razorpay');
    return safeEqual(hmacSha256Hex(env.RAZORPAY_KEY_SECRET, `${orderId}|${paymentId}`), signature);
  }

  /** Webhook signature: HMAC_SHA256(raw_body, webhook_secret) in X-Razorpay-Signature. */
  verifyWebhook(rawBody: Buffer, signature: string | undefined) {
    if (!env.RAZORPAY_WEBHOOK_SECRET) throw NotConfigured('Razorpay webhooks');
    if (!signature) return false;
    return safeEqual(hmacSha256Hex(env.RAZORPAY_WEBHOOK_SECRET, rawBody), signature);
  }
}
