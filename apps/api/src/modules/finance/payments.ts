import { Controller, Get, Headers, HttpCode, Injectable, Logger, Param, Post, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { PaymentOrder, Prisma } from '@tsr/db';
import { randomUUID } from 'crypto';
import { env } from '../../config/env';
import { AuditService } from '../../common/audit.service';
import { Actor, AuthedRequest, can, CurrentActor, Perms, Public, SkipCsrf } from '../../common/auth/actor';
import { invoiceScope } from '../../common/auth/scope';
import { AppError, BadRequest, Forbidden, NotConfigured, NotFound, Unprocessable } from '../../common/errors';
import { listQuery, paginated } from '../../common/pagination';
import { PrismaService } from '../../common/prisma.service';
import { ApiZodBody, ZBody, ZQuery, z } from '../../common/zod';
import { QueueService } from '../queue/queue.module';
import { LedgerService } from './ledger.service';
import { D, fromMinor, toMinor } from './money';
import { RazorpayProvider } from './providers/razorpay.provider';
import { StripeProvider } from './providers/stripe.provider';
import { HttpStatus } from '@nestjs/common';

const orderSchema = z.object({ provider: z.enum(['RAZORPAY', 'STRIPE']).optional() });
const razorpayVerifySchema = z.object({
  razorpay_order_id: z.string().min(5).max(100),
  razorpay_payment_id: z.string().min(5).max(100),
  razorpay_signature: z.string().min(20).max(256),
});
const manualSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.coerce.number().positive().max(1e12),
  method: z.enum(['BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'OTHER']),
  reference: z.string().trim().min(3).max(150),
  paidAt: z.coerce.date().optional(),
  note: z.string().max(500).optional(),
});
const refundSchema = z.object({ amount: z.coerce.number().positive().max(1e12), reason: z.string().trim().min(5).max(500) });
const paymentList = listQuery({ status: z.string().max(30).optional(), provider: z.enum(['RAZORPAY', 'STRIPE', 'MANUAL']).optional() });
const txList = listQuery({ type: z.enum(['INVOICE_PAYMENT', 'REFUND', 'PAYOUT', 'ADJUSTMENT', 'REVERSAL']).optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional() });
const webhookList = listQuery({ status: z.enum(['RECEIVED', 'PROCESSED', 'IGNORED', 'FAILED']).optional(), provider: z.enum(['RAZORPAY', 'STRIPE']).optional() });

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly razorpay: RazorpayProvider,
    private readonly stripe: StripeProvider,
    private readonly audit: AuditService,
  ) {}

  private async currencyDecimals(code: string) {
    return (await this.prisma.currency.findUnique({ where: { code } }))?.decimals ?? 2;
  }

  /** Server-side order creation. The amount always comes from the invoice, never the client. */
  async createOrder(actor: Actor, invoicePublicId: string, requested?: 'RAZORPAY' | 'STRIPE', idempotencyKey?: string) {
    if (!can(actor, 'payment.pay.own', 'payment.manage')) throw Forbidden();
    const invoice = await this.prisma.invoice.findFirst({ where: { publicId: invoicePublicId, ...invoiceScope(actor) }, include: { client: true } });
    if (!invoice) throw NotFound('Invoice');
    if (!['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status)) throw Unprocessable(`This invoice is ${invoice.status.toLowerCase()} and cannot be paid online`);
    if (D(invoice.balanceDue).lte(0)) throw Unprocessable('Nothing is due on this invoice');

    const provider = requested ?? (invoice.currencyCode === 'INR' ? 'RAZORPAY' : 'STRIPE');
    if (provider === 'RAZORPAY' && invoice.currencyCode !== 'INR') throw BadRequest('Razorpay is used for INR invoices; use the international gateway for other currencies');
    const key = (idempotencyKey ?? '').slice(0, 100) || null;

    // Reuse an open order for the same amount (prevents duplicate orders on refresh/double-click)
    const open = await this.prisma.paymentOrder.findFirst({
      where: { invoiceId: invoice.id, provider, status: { in: ['CREATED', 'ATTEMPTED'] }, amount: invoice.balanceDue, createdAt: { gt: new Date(Date.now() - 30 * 60 * 1000) } },
      orderBy: { createdAt: 'desc' },
    });
    if (open) return this.presentOrder(open, invoice.invoiceNumber, invoice.client.email, actor);
    if (key) {
      const byKey = await this.prisma.paymentOrder.findUnique({ where: { idempotencyKey: key } });
      if (byKey) {
        if (byKey.invoiceId !== invoice.id) throw Unprocessable('Idempotency key reused for a different invoice');
        return this.presentOrder(byKey, invoice.invoiceNumber, invoice.client.email, actor);
      }
    }

    const decimals = await this.currencyDecimals(invoice.currencyCode);
    const amountMinor = toMinor(invoice.balanceDue, decimals);
    const idem = key ?? randomUUID();
    const localId = randomUUID();
    let providerOrderId: string;
    let metadata: Record<string, unknown> = {};

    if (provider === 'RAZORPAY') {
      if (!this.razorpay.configured) throw NotConfigured('Razorpay');
      const order = await this.razorpay.createOrder({ amountMinor, currency: invoice.currencyCode, receipt: invoice.invoiceNumber ?? invoice.publicId, notes: { invoice: invoice.publicId, paymentOrder: localId } });
      if (order.amount !== amountMinor || order.currency !== invoice.currencyCode) throw new AppError(HttpStatus.BAD_GATEWAY, 'PROVIDER_MISMATCH', 'Payment provider returned an unexpected order');
      providerOrderId = order.id;
    } else {
      if (!this.stripe.configured) throw NotConfigured('International payments (Stripe)');
      const session = await this.stripe.createCheckoutSession({
        amountMinor,
        currency: invoice.currencyCode,
        description: `Invoice ${invoice.invoiceNumber}`,
        customerEmail: invoice.client.email,
        successUrl: `${env.APP_URL}/client/invoices/${invoice.publicId}?payment=processing`,
        cancelUrl: `${env.APP_URL}/client/invoices/${invoice.publicId}?payment=cancelled`,
        metadata: { invoiceId: invoice.publicId, paymentOrderId: localId },
        idempotencyKey: idem,
      });
      providerOrderId = session.id;
      metadata = { checkoutUrl: session.url };
    }

    const order = await this.prisma.paymentOrder.create({
      data: { publicId: localId, invoiceId: invoice.id, provider, providerOrderId, amount: invoice.balanceDue, currencyCode: invoice.currencyCode, idempotencyKey: idem, createdById: actor.userId, metadata: metadata as never, expiresAt: new Date(Date.now() + 24 * 3600 * 1000) },
    });
    await this.audit.log(actor, 'payment.order_created', 'payment_order', order.publicId, { provider, amount: order.amount.toString(), currency: order.currencyCode, invoice: invoice.publicId });
    return this.presentOrder(order, invoice.invoiceNumber, invoice.client.email, actor);
  }

  private presentOrder(order: PaymentOrder, invoiceNumber: string | null, email: string, actor: Actor) {
    const decimalsGuess = 2;
    return {
      id: order.publicId,
      provider: order.provider,
      amount: order.amount,
      currency: order.currencyCode,
      ...(order.provider === 'RAZORPAY'
        ? { razorpay: { keyId: this.razorpay.keyId, orderId: order.providerOrderId, amount: toMinor(order.amount, decimalsGuess), currency: order.currencyCode, name: 'The SEO Rush', description: `Invoice ${invoiceNumber}`, prefill: { email, name: actor.fullName } } }
        : { checkoutUrl: (order.metadata as { checkoutUrl?: string } | null)?.checkoutUrl }),
    };
  }

  /**
   * Razorpay checkout callback. The signature proves the IDs are genuine; we then fetch the
   * payment from Razorpay to confirm it is captured for the right order and amount.
   */
  async verifyRazorpay(actor: Actor, dto: z.infer<typeof razorpayVerifySchema>) {
    const order = await this.prisma.paymentOrder.findUnique({ where: { provider_providerOrderId: { provider: 'RAZORPAY', providerOrderId: dto.razorpay_order_id } }, include: { invoice: true } });
    if (!order) throw NotFound('Payment order');
    const visible = await this.prisma.invoice.count({ where: { id: order.invoiceId, ...invoiceScope(actor) } });
    if (!visible) throw NotFound('Payment order');
    if (!this.razorpay.verifyCheckoutSignature(dto.razorpay_order_id, dto.razorpay_payment_id, dto.razorpay_signature)) {
      await this.audit.log(actor, 'payment.signature_invalid', 'payment_order', order.publicId);
      throw new AppError(HttpStatus.BAD_REQUEST, 'SIGNATURE_INVALID', 'Payment signature verification failed');
    }
    await this.prisma.paymentOrder.update({ where: { id: order.id }, data: { status: order.status === 'CREATED' ? 'ATTEMPTED' : order.status } });
    const payment = await this.razorpay.fetchPayment(dto.razorpay_payment_id);
    const decimals = await this.currencyDecimals(order.currencyCode);
    if (payment.order_id !== order.providerOrderId || payment.currency !== order.currencyCode || payment.amount !== toMinor(order.amount, decimals)) {
      throw new AppError(HttpStatus.BAD_REQUEST, 'PAYMENT_MISMATCH', 'Payment details do not match the order');
    }
    if (payment.status !== 'captured') {
      // authorized-but-not-captured payments are finalised by the payment.captured webhook
      return { status: 'processing', message: 'Payment is being confirmed. You will be notified once it is captured.' };
    }
    const result = await this.ledger.recordCapturedPayment(
      { invoiceId: order.invoiceId, paymentOrderId: order.id, provider: 'RAZORPAY', providerPaymentId: payment.id, amount: fromMinor(payment.amount, decimals), currencyCode: payment.currency, method: payment.method, source: 'SIGNATURE', metadata: { razorpayOrderId: payment.order_id } },
      actor,
    );
    return { status: 'paid', invoiceStatus: result.invoice.status, duplicate: result.duplicate };
  }

  /** Bank transfer / UPI / cheque recorded by finance staff after checking the bank statement. */
  async recordManual(actor: Actor, dto: z.infer<typeof manualSchema>) {
    const invoice = await this.prisma.invoice.findFirst({ where: { publicId: dto.invoiceId, organizationId: actor.orgId } });
    if (!invoice) throw NotFound('Invoice');
    if (!['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(invoice.status)) throw Unprocessable(`Cannot record a payment on a ${invoice.status.toLowerCase()} invoice`);
    const result = await this.ledger.recordCapturedPayment(
      {
        invoiceId: invoice.id, provider: 'MANUAL', providerPaymentId: `manual:${dto.method}:${dto.reference}`.slice(0, 191), amount: D(dto.amount), currencyCode: invoice.currencyCode,
        method: dto.method, source: 'MANUAL', capturedAt: dto.paidAt ?? new Date(), metadata: { reference: dto.reference, note: dto.note }, recordedById: actor.userId,
      },
      actor,
    );
    if (result.duplicate) throw Unprocessable('A payment with this method and reference is already recorded');
    return { paymentId: result.payment.publicId, invoiceStatus: result.invoice.status };
  }

  async refund(actor: Actor, paymentPublicId: string, dto: z.infer<typeof refundSchema>) {
    const payment = await this.prisma.payment.findFirst({ where: { publicId: paymentPublicId, organizationId: actor.orgId } });
    if (!payment) throw NotFound('Payment');
    if (!['CAPTURED', 'PARTIALLY_REFUNDED'].includes(payment.status)) throw Unprocessable('Only captured payments can be refunded');
    const pendingRefunds = await this.prisma.refund.aggregate({ where: { paymentId: payment.id, status: 'PENDING' }, _sum: { amount: true } });
    const refundable = D(payment.amount).sub(payment.amountRefunded).sub(pendingRefunds._sum.amount ?? 0);
    const amount = D(dto.amount);
    if (amount.gt(refundable)) throw Unprocessable(`Maximum refundable amount is ${refundable.toFixed(2)} ${payment.currencyCode}`);

    const refund = await this.prisma.refund.create({ data: { paymentId: payment.id, provider: payment.provider, amount, currencyCode: payment.currencyCode, reason: dto.reason, requestedById: actor.userId } });
    await this.audit.log(actor, 'refund.requested', 'refund', refund.publicId, { payment: payment.publicId, amount: amount.toString() });
    const decimals = await this.currencyDecimals(payment.currencyCode);

    try {
      if (payment.provider === 'MANUAL') {
        await this.ledger.applyProcessedRefund({ refundId: refund.id, providerRefundId: `manual-refund:${refund.publicId}` }, actor);
      } else if (payment.provider === 'RAZORPAY') {
        const r = await this.razorpay.refund(payment.providerPaymentId, toMinor(amount, decimals), { refund: refund.publicId });
        await this.prisma.refund.update({ where: { id: refund.id }, data: { providerRefundId: r.id } });
        if (r.status === 'processed') await this.ledger.applyProcessedRefund({ refundId: refund.id, providerRefundId: r.id }, actor);
      } else {
        const r = await this.stripe.refund(payment.providerPaymentId, toMinor(amount, decimals), `refund-${refund.publicId}`, { refund: refund.publicId });
        await this.prisma.refund.update({ where: { id: refund.id }, data: { providerRefundId: r.id } });
        if (r.status === 'succeeded') await this.ledger.applyProcessedRefund({ refundId: refund.id, providerRefundId: r.id }, actor);
      }
    } catch (e) {
      await this.prisma.refund.update({ where: { id: refund.id }, data: { status: 'FAILED', failureReason: (e as Error).message.slice(0, 500) } });
      await this.audit.log(actor, 'refund.failed', 'refund', refund.publicId, { error: (e as Error).message });
      throw e;
    }
    return this.prisma.refund.findUniqueOrThrow({ where: { id: refund.id } });
  }

  /** Reconcile an open order with the provider (used by admins and the scheduled worker). */
  async reconcileOrder(orderId: number, actor?: Actor | null) {
    const order = await this.prisma.paymentOrder.findUniqueOrThrow({ where: { id: orderId } });
    if (order.status === 'PAID') return { status: 'PAID', changed: false };
    const decimals = await this.currencyDecimals(order.currencyCode);
    if (order.provider === 'RAZORPAY' && this.razorpay.configured) {
      const { items } = await this.razorpay.fetchOrderPayments(order.providerOrderId);
      const captured = items.find((p) => p.status === 'captured' && p.amount === toMinor(order.amount, decimals) && p.currency === order.currencyCode);
      if (captured) {
        await this.ledger.recordCapturedPayment({ invoiceId: order.invoiceId, paymentOrderId: order.id, provider: 'RAZORPAY', providerPaymentId: captured.id, amount: fromMinor(captured.amount, decimals), currencyCode: captured.currency, method: captured.method, source: 'WEBHOOK', metadata: { reconciled: true } }, actor);
        return { status: 'PAID', changed: true };
      }
      if (items.length && items.every((p) => p.status === 'failed')) await this.prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'FAILED' } });
    } else if (order.provider === 'STRIPE' && this.stripe.configured) {
      const s = await this.stripe.retrieveSession(order.providerOrderId);
      if (s.payment_status === 'paid' && s.payment_intent && s.amount_total === toMinor(order.amount, decimals)) {
        await this.ledger.recordCapturedPayment({ invoiceId: order.invoiceId, paymentOrderId: order.id, provider: 'STRIPE', providerPaymentId: s.payment_intent, amount: fromMinor(s.amount_total, decimals), currencyCode: s.currency.toUpperCase(), method: 'card', source: 'WEBHOOK', metadata: { reconciled: true, sessionId: s.id } }, actor);
        return { status: 'PAID', changed: true };
      }
    }
    if (order.expiresAt && order.expiresAt < new Date() && order.status !== 'FAILED') {
      await this.prisma.paymentOrder.update({ where: { id: order.id }, data: { status: 'EXPIRED' } });
      return { status: 'EXPIRED', changed: true };
    }
    return { status: order.status, changed: false };
  }

  async reconcileOpenOrders() {
    const orders = await this.prisma.paymentOrder.findMany({ where: { status: { in: ['CREATED', 'ATTEMPTED'] }, createdAt: { lt: new Date(Date.now() - 15 * 60 * 1000) } }, take: 100, orderBy: { createdAt: 'asc' } });
    let changed = 0;
    for (const o of orders) {
      try {
        if ((await this.reconcileOrder(o.id)).changed) changed++;
      } catch (e) {
        this.logger.warn(`reconcile ${o.publicId} failed: ${(e as Error).message}`);
      }
    }
    return { checked: orders.length, changed };
  }

  async listPayments(actor: Actor, q: z.infer<typeof paymentList>) {
    const where: Prisma.PaymentWhereInput = {
      ...(can(actor, 'payment.read') ? { organizationId: actor.orgId } : { invoice: invoiceScope(actor) }),
      ...(q.status ? { status: q.status as never } : {}),
      ...(q.provider ? { provider: q.provider } : {}),
      ...(q.search ? { OR: [{ providerPaymentId: { contains: q.search } }, { invoice: { invoiceNumber: { contains: q.search } } }] } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.payment.findMany({
        where, orderBy: { createdAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize,
        select: {
          publicId: true, provider: true, providerPaymentId: true, amount: true, amountRefunded: true, currencyCode: true, status: true, method: true, verificationSource: true, capturedAt: true, createdAt: true,
          invoice: { select: { publicId: true, invoiceNumber: true, client: { select: { companyName: true } } } },
          refunds: can(actor, 'payment.read') ? { select: { publicId: true, amount: true, status: true, createdAt: true } } : false,
        },
      }),
      this.prisma.payment.count({ where }),
    ]);
    return paginated(data, total, q);
  }

  async transactions(actor: Actor, q: z.infer<typeof txList>) {
    const where: Prisma.FinancialTransactionWhereInput = {
      organizationId: actor.orgId,
      ...(q.type ? { type: q.type } : {}),
      ...(q.from || q.to ? { occurredAt: { ...(q.from ? { gte: q.from } : {}), ...(q.to ? { lte: q.to } : {}) } } : {}),
      ...(q.search ? { OR: [{ referenceNumber: { contains: q.search } }, { description: { contains: q.search } }] } : {}),
    };
    const [data, total, sums] = await Promise.all([
      this.prisma.financialTransaction.findMany({ where, orderBy: { occurredAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize }),
      this.prisma.financialTransaction.count({ where }),
      this.prisma.financialTransaction.groupBy({ by: ['currencyCode', 'direction'], where, _sum: { amount: true } }),
    ]);
    return { ...paginated(data, total, q), totals: sums.map((s) => ({ currency: s.currencyCode, direction: s.direction, amount: s._sum.amount })) };
  }

  async webhookEvents(q: z.infer<typeof webhookList>) {
    const where = { ...(q.status ? { status: q.status } : {}), ...(q.provider ? { provider: q.provider } : {}), ...(q.search ? { eventType: { contains: q.search } } : {}) };
    const [data, total] = await Promise.all([
      this.prisma.paymentWebhookEvent.findMany({ where, orderBy: { receivedAt: 'desc' }, skip: (q.page - 1) * q.pageSize, take: q.pageSize, select: { id: true, provider: true, eventId: true, eventType: true, status: true, attempts: true, error: true, receivedAt: true, processedAt: true } }),
      this.prisma.paymentWebhookEvent.count({ where }),
    ]);
    return paginated(data, total, q);
  }
}

/** Webhook ingestion: verify signature → store once (unique provider+eventId) → enqueue. */
@Injectable()
export class WebhookIngestService {
  private readonly logger = new Logger(WebhookIngestService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly razorpay: RazorpayProvider,
    private readonly stripe: StripeProvider,
    private readonly queue: QueueService,
  ) {}

  async ingest(provider: 'RAZORPAY' | 'STRIPE', raw: Buffer | undefined, headers: Record<string, string | undefined>) {
    if (!raw?.length) throw BadRequest('Empty webhook body');
    const valid = provider === 'RAZORPAY' ? this.razorpay.verifyWebhook(raw, headers['x-razorpay-signature']) : this.stripe.verifyWebhook(raw, headers['stripe-signature']);
    if (!valid) {
      this.logger.warn(`Rejected ${provider} webhook with invalid signature`);
      throw new AppError(HttpStatus.BAD_REQUEST, 'SIGNATURE_INVALID', 'Invalid webhook signature');
    }
    let payload: { id?: string; event?: string; type?: string };
    try {
      payload = JSON.parse(raw.toString('utf8'));
    } catch {
      throw BadRequest('Malformed JSON');
    }
    const eventId = provider === 'RAZORPAY' ? headers['x-razorpay-event-id'] ?? `${payload.event}:${raw.length}:${raw.toString('base64').slice(-32)}` : payload.id;
    if (!eventId) throw BadRequest('Missing event id');
    const eventType = (provider === 'RAZORPAY' ? payload.event : payload.type) ?? 'unknown';
    try {
      const evt = await this.prisma.paymentWebhookEvent.create({ data: { provider, eventId: eventId.slice(0, 191), eventType: eventType.slice(0, 100), signatureValid: true, payload: payload as never } });
      await this.queue.processWebhook(evt.id);
      return { received: true };
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') return { received: true, duplicate: true };
      throw e;
    }
  }
}

@ApiTags('Finance · Payments')
@Controller({ path: 'payments', version: '1' })
export class PaymentsController {
  constructor(private readonly svc: PaymentsService) {}

  @Get() @Perms('payment.read', 'invoice.read.own')
  list(@CurrentActor() a: Actor, @ZQuery(paymentList) q: z.infer<typeof paymentList>) { return this.svc.listPayments(a, q); }

  @Post('invoices/:invoiceId/order') @Perms('payment.pay.own', 'payment.manage') @ApiZodBody(orderSchema)
  order(@CurrentActor() a: Actor, @Param('invoiceId') id: string, @ZBody(orderSchema) b: z.infer<typeof orderSchema>, @Headers('idempotency-key') key?: string) {
    return this.svc.createOrder(a, id, b.provider, key);
  }

  @Post('razorpay/verify') @HttpCode(200) @Perms('payment.pay.own', 'payment.manage') @ApiZodBody(razorpayVerifySchema)
  verify(@CurrentActor() a: Actor, @ZBody(razorpayVerifySchema) b: z.infer<typeof razorpayVerifySchema>) { return this.svc.verifyRazorpay(a, b); }

  @Post('manual') @Perms('payment.manage') @ApiZodBody(manualSchema)
  manual(@CurrentActor() a: Actor, @ZBody(manualSchema) b: z.infer<typeof manualSchema>) { return this.svc.recordManual(a, b); }

  @Post(':id/refunds') @Perms('payment.manage') @ApiZodBody(refundSchema)
  refund(@CurrentActor() a: Actor, @Param('id') id: string, @ZBody(refundSchema) b: z.infer<typeof refundSchema>) { return this.svc.refund(a, id, b); }

  @Post('orders/:id/reconcile') @Perms('payment.manage')
  async reconcile(@CurrentActor() a: Actor, @Param('id') id: string) {
    const o = await this.svc['prisma'].paymentOrder.findFirst({ where: { publicId: id, invoice: { organizationId: a.orgId } } });
    if (!o) throw NotFound('Payment order');
    return this.svc.reconcileOrder(o.id, a);
  }

  @Get('transactions') @Perms('payment.read')
  transactions(@CurrentActor() a: Actor, @ZQuery(txList) q: z.infer<typeof txList>) { return this.svc.transactions(a, q); }

  @Get('webhook-events') @Perms('payment.read')
  events(@ZQuery(webhookList) q: z.infer<typeof webhookList>) { return this.svc.webhookEvents(q); }
}

@ApiTags('Finance · Webhooks')
@Public()
@SkipCsrf()
@SkipThrottle()
@Controller({ path: 'webhooks', version: '1' })
export class WebhooksController {
  constructor(private readonly ingest: WebhookIngestService) {}

  @Post('razorpay') @HttpCode(200)
  razorpay(@Req() req: AuthedRequest, @Headers() headers: Record<string, string>) { return this.ingest.ingest('RAZORPAY', req.rawBody, headers); }

  @Post('stripe') @HttpCode(200)
  stripe(@Req() req: AuthedRequest, @Headers() headers: Record<string, string>) { return this.ingest.ingest('STRIPE', req.rawBody, headers); }
}
