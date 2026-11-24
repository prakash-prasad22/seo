import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { LedgerService } from './ledger.service';
import { fromMinor, toMinor } from './money';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Processes stored, signature-verified webhook events. Safe to run repeatedly:
 * ledger operations are idempotent and events are marked PROCESSED/IGNORED.
 */
@Injectable()
export class WebhookProcessorService {
  private readonly logger = new Logger(WebhookProcessorService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
  ) {}

  private async decimals(code: string) {
    return (await this.prisma.currency.findUnique({ where: { code } }))?.decimals ?? 2;
  }

  async process(eventId: number) {
    const evt = await this.prisma.paymentWebhookEvent.findUnique({ where: { id: eventId } });
    if (!evt || evt.status === 'PROCESSED' || evt.status === 'IGNORED') return;
    await this.prisma.paymentWebhookEvent.update({ where: { id: evt.id }, data: { attempts: { increment: 1 } } });
    try {
      const handled = evt.provider === 'RAZORPAY' ? await this.razorpay(evt.eventType, evt.payload as Json) : await this.stripe(evt.eventType, evt.payload as Json);
      await this.prisma.paymentWebhookEvent.update({ where: { id: evt.id }, data: { status: handled ? 'PROCESSED' : 'IGNORED', processedAt: new Date(), error: null } });
    } catch (e) {
      await this.prisma.paymentWebhookEvent.update({ where: { id: evt.id }, data: { status: 'FAILED', error: (e as Error).message.slice(0, 2000) } });
      throw e; // BullMQ retries with backoff
    }
  }

  private async razorpay(type: string, body: Json): Promise<boolean> {
    switch (type) {
      case 'payment.captured':
      case 'order.paid': {
        const p = body.payload?.payment?.entity as Json | undefined;
        if (!p || p.status !== 'captured') return false;
        const order = await this.prisma.paymentOrder.findUnique({ where: { provider_providerOrderId: { provider: 'RAZORPAY', providerOrderId: p.order_id } } });
        if (!order) {
          this.logger.warn(`Razorpay payment ${p.id} for unknown order ${p.order_id}`);
          return false;
        }
        const d = await this.decimals(order.currencyCode);
        if (p.currency !== order.currencyCode || p.amount !== toMinor(order.amount, d)) throw new Error(`Amount/currency mismatch for order ${order.publicId}`);
        await this.ledger.recordCapturedPayment({ invoiceId: order.invoiceId, paymentOrderId: order.id, provider: 'RAZORPAY', providerPaymentId: p.id, amount: fromMinor(p.amount, d), currencyCode: p.currency, method: p.method, source: 'WEBHOOK', capturedAt: p.created_at ? new Date(p.created_at * 1000) : undefined, metadata: { event: type } });
        return true;
      }
      case 'payment.failed': {
        const p = body.payload?.payment?.entity as Json | undefined;
        if (!p) return false;
        await this.prisma.paymentOrder.updateMany({ where: { provider: 'RAZORPAY', providerOrderId: p.order_id, status: { in: ['CREATED', 'ATTEMPTED'] } }, data: { status: 'ATTEMPTED' } });
        return true;
      }
      case 'refund.processed':
      case 'refund.failed': {
        const r = body.payload?.refund?.entity as Json | undefined;
        if (!r) return false;
        const refund = await this.findOrCreateRefund('RAZORPAY', r.id, r.payment_id, r.amount, r.currency);
        if (!refund) return false;
        if (type === 'refund.failed') {
          await this.prisma.refund.update({ where: { id: refund.id }, data: { status: 'FAILED', failureReason: 'Provider reported failure' } });
          return true;
        }
        await this.ledger.applyProcessedRefund({ refundId: refund.id, providerRefundId: r.id });
        return true;
      }
      default:
        return false;
    }
  }

  private async stripe(type: string, body: Json): Promise<boolean> {
    const obj = body.data?.object as Json | undefined;
    if (!obj) return false;
    switch (type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        if (obj.payment_status !== 'paid' || !obj.payment_intent) return false;
        const order = await this.prisma.paymentOrder.findUnique({ where: { provider_providerOrderId: { provider: 'STRIPE', providerOrderId: obj.id } } });
        if (!order) return false;
        const currency = String(obj.currency).toUpperCase();
        const d = await this.decimals(order.currencyCode);
        if (currency !== order.currencyCode || obj.amount_total !== toMinor(order.amount, d)) throw new Error(`Amount/currency mismatch for order ${order.publicId}`);
        await this.ledger.recordCapturedPayment({ invoiceId: order.invoiceId, paymentOrderId: order.id, provider: 'STRIPE', providerPaymentId: obj.payment_intent, amount: fromMinor(obj.amount_total, d), currencyCode: currency, method: 'card', source: 'WEBHOOK', metadata: { sessionId: obj.id, event: type } });
        return true;
      }
      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired':
        await this.prisma.paymentOrder.updateMany({ where: { provider: 'STRIPE', providerOrderId: obj.id, status: { in: ['CREATED', 'ATTEMPTED'] } }, data: { status: type.endsWith('expired') ? 'EXPIRED' : 'FAILED' } });
        return true;
      case 'charge.refunded': {
        const refunds = (obj.refunds?.data ?? []) as Json[];
        let any = false;
        for (const r of refunds) {
          if (r.status !== 'succeeded') continue;
          const refund = await this.findOrCreateRefund('STRIPE', r.id, obj.payment_intent, r.amount, String(r.currency).toUpperCase());
          if (refund) {
            await this.ledger.applyProcessedRefund({ refundId: refund.id, providerRefundId: r.id });
            any = true;
          }
        }
        return any;
      }
      default:
        return false;
    }
  }

  /** Refunds may originate from the provider dashboard — record them too. */
  private async findOrCreateRefund(provider: 'RAZORPAY' | 'STRIPE', providerRefundId: string, providerPaymentId: string, amountMinor: number, currency: string) {
    const existing = await this.prisma.refund.findUnique({ where: { provider_providerRefundId: { provider, providerRefundId } } });
    if (existing) return existing;
    const payment = await this.prisma.payment.findUnique({ where: { provider_providerPaymentId: { provider, providerPaymentId } } });
    if (!payment) return null;
    const d = await this.decimals(currency);
    // A pending refund we initiated but have not yet linked to a provider id
    const pending = await this.prisma.refund.findFirst({ where: { paymentId: payment.id, status: 'PENDING', providerRefundId: null, amount: fromMinor(amountMinor, d) } });
    if (pending) return this.prisma.refund.update({ where: { id: pending.id }, data: { providerRefundId } });
    return this.prisma.refund.create({ data: { paymentId: payment.id, provider, providerRefundId, amount: fromMinor(amountMinor, d), currencyCode: currency, reason: 'Initiated from provider dashboard' } });
  }
}
