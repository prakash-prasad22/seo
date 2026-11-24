import { Injectable, Logger } from '@nestjs/common';
import type { PaymentProvider, Prisma, VerificationSource } from '@tsr/db';
import { AuditService } from '../../common/audit.service';
import type { Actor } from '../../common/auth/actor';
import { Unprocessable } from '../../common/errors';
import { PrismaService } from '../../common/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { balanceDue, D, deriveInvoiceStatus } from './money';

export interface CapturedPaymentInput {
  invoiceId: number;
  paymentOrderId?: number | null;
  provider: PaymentProvider;
  providerPaymentId: string;
  amount: Prisma.Decimal;
  currencyCode: string;
  method?: string | null;
  source: VerificationSource;
  capturedAt?: Date;
  metadata?: Record<string, unknown>;
  recordedById?: number | null;
}

export interface ProcessedRefundInput {
  refundId: number;
  providerRefundId?: string | null;
  processedAt?: Date;
}

/**
 * The ONLY place where money is applied to invoices. Every mutation:
 *  - runs in a transaction with the invoice row locked (SELECT … FOR UPDATE)
 *  - is idempotent on (provider, providerPaymentId) / refund id
 *  - writes an immutable financial_transactions row and invoice status history
 */
@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async recordCapturedPayment(input: CapturedPaymentInput, actor?: Actor | null) {
    const result = await this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${input.invoiceId} FOR UPDATE`;
        const invoice = await tx.invoice.findUniqueOrThrow({ where: { id: input.invoiceId } });
        const existing = await tx.payment.findUnique({ where: { provider_providerPaymentId: { provider: input.provider, providerPaymentId: input.providerPaymentId } } });
        if (existing && ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'].includes(existing.status)) {
          return { payment: existing, invoice, duplicate: true };
        }
        if (invoice.currencyCode !== input.currencyCode) {
          throw Unprocessable(`Payment currency ${input.currencyCode} does not match invoice currency ${invoice.currencyCode}`);
        }
        if (input.amount.lte(0)) throw Unprocessable('Payment amount must be positive');

        const flags: Record<string, unknown> = {};
        if (['VOID', 'DRAFT'].includes(invoice.status)) flags.invoiceNotPayable = invoice.status; // recorded for refund handling
        if (input.amount.gt(invoice.balanceDue)) flags.overpayment = input.amount.sub(invoice.balanceDue).toString();

        const data = {
          organizationId: invoice.organizationId,
          invoiceId: invoice.id,
          paymentOrderId: input.paymentOrderId ?? null,
          provider: input.provider,
          providerPaymentId: input.providerPaymentId,
          amount: input.amount,
          currencyCode: input.currencyCode,
          status: 'CAPTURED' as const,
          method: input.method ?? null,
          verificationSource: input.source,
          verifiedAt: new Date(),
          capturedAt: input.capturedAt ?? new Date(),
          recordedById: input.recordedById ?? null,
          metadata: { ...(input.metadata ?? {}), ...flags } as never,
        };
        const payment = existing ? await tx.payment.update({ where: { id: existing.id }, data }) : await tx.payment.create({ data });

        await tx.financialTransaction.create({
          data: {
            organizationId: invoice.organizationId, type: 'INVOICE_PAYMENT', direction: 'CREDIT', amount: input.amount, currencyCode: input.currencyCode,
            invoiceId: invoice.id, paymentId: payment.id, description: `Payment for invoice ${invoice.invoiceNumber ?? invoice.publicId}`,
            referenceNumber: input.providerPaymentId, occurredAt: payment.capturedAt ?? new Date(), createdById: input.recordedById ?? null,
          },
        });

        let updated = invoice;
        if (!flags.invoiceNotPayable) {
          const amountPaid = invoice.amountPaid.add(input.amount);
          const status = deriveInvoiceStatus({ ...invoice, amountPaid });
          updated = await tx.invoice.update({ where: { id: invoice.id }, data: { amountPaid, balanceDue: balanceDue(invoice.total, amountPaid), status: status as never } });
          if (status !== invoice.status) {
            await tx.invoiceStatusHistory.create({ data: { invoiceId: invoice.id, fromStatus: invoice.status, toStatus: status as never, note: `Payment ${input.providerPaymentId} (${input.source})`, changedById: input.recordedById ?? null } });
          }
        }
        if (input.paymentOrderId) await tx.paymentOrder.update({ where: { id: input.paymentOrderId }, data: { status: 'PAID' } });
        return { payment, invoice: updated, duplicate: false };
      },
      { isolationLevel: 'ReadCommitted', timeout: 15_000 },
    );

    if (!result.duplicate) {
      await this.audit.log(actor ?? null, 'payment.captured', 'payment', result.payment.publicId, {
        invoice: result.invoice.publicId, amount: input.amount.toString(), currency: input.currencyCode, provider: input.provider, source: input.source,
      });
      const contacts = await this.prisma.clientContact.findMany({ where: { clientId: result.invoice.clientId, userId: { not: null }, canViewBilling: true }, select: { userId: true } });
      await this.notifications.notify({
        userIds: contacts.map((c) => c.userId!),
        type: 'payment.received',
        title: `Payment received for invoice ${result.invoice.invoiceNumber}`,
        body: `${input.currencyCode} ${D(input.amount).toFixed(2)}`,
        link: `/client/invoices/${result.invoice.publicId}`,
      });
    } else {
      this.logger.log(`Duplicate payment ignored: ${input.provider}/${input.providerPaymentId}`);
    }
    return result;
  }

  /** Apply a refund that the provider confirmed as processed (or a manual refund). Idempotent. */
  async applyProcessedRefund(input: ProcessedRefundInput, actor?: Actor | null) {
    const result = await this.prisma.$transaction(
      async (tx) => {
        const refund = await tx.refund.findUniqueOrThrow({ where: { id: input.refundId }, include: { payment: true } });
        if (refund.status === 'PROCESSED') return { refund, duplicate: true };
        await tx.$queryRaw`SELECT id FROM invoices WHERE id = ${refund.payment.invoiceId} FOR UPDATE`;
        const payment = await tx.payment.findUniqueOrThrow({ where: { id: refund.paymentId } });
        const newRefunded = payment.amountRefunded.add(refund.amount);
        if (newRefunded.gt(payment.amount)) throw Unprocessable('Refund exceeds captured amount');

        const processed = await tx.refund.update({
          where: { id: refund.id },
          data: { status: 'PROCESSED', processedAt: input.processedAt ?? new Date(), providerRefundId: input.providerRefundId ?? refund.providerRefundId },
        });
        await tx.payment.update({ where: { id: payment.id }, data: { amountRefunded: newRefunded, status: newRefunded.gte(payment.amount) ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
        const invoice = await tx.invoice.findUniqueOrThrow({ where: { id: payment.invoiceId } });
        const amountRefunded = invoice.amountRefunded.add(refund.amount);
        const status = deriveInvoiceStatus({ ...invoice, amountRefunded });
        await tx.invoice.update({ where: { id: invoice.id }, data: { amountRefunded, status: status as never } });
        if (status !== invoice.status) {
          await tx.invoiceStatusHistory.create({ data: { invoiceId: invoice.id, fromStatus: invoice.status, toStatus: status as never, note: `Refund ${processed.publicId}`, changedById: actor?.userId ?? null } });
        }
        await tx.financialTransaction.create({
          data: {
            organizationId: invoice.organizationId, type: 'REFUND', direction: 'DEBIT', amount: refund.amount, currencyCode: refund.currencyCode,
            invoiceId: invoice.id, paymentId: payment.id, refundId: refund.id, description: `Refund for invoice ${invoice.invoiceNumber}`,
            referenceNumber: processed.providerRefundId, occurredAt: processed.processedAt ?? new Date(), createdById: actor?.userId ?? null,
          },
        });
        return { refund: processed, duplicate: false };
      },
      { isolationLevel: 'ReadCommitted', timeout: 15_000 },
    );
    if (!result.duplicate) await this.audit.log(actor ?? null, 'refund.processed', 'refund', result.refund.publicId, { amount: result.refund.amount.toString() });
    return result;
  }
}
