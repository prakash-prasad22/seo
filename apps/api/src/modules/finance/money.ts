import { Prisma } from '@tsr/db';

/** All money math uses decimal arithmetic (never JS floats). */
export const D = (v: Prisma.Decimal.Value) => new Prisma.Decimal(v);
export const ZERO = D(0);
export const round2 = (v: Prisma.Decimal) => v.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

export interface LineInput {
  quantity: Prisma.Decimal.Value;
  unitPrice: Prisma.Decimal.Value;
  discount?: Prisma.Decimal.Value;
  taxRate?: Prisma.Decimal.Value; // percent
}

export function computeLine(l: LineInput) {
  const qty = D(l.quantity);
  const gross = round2(qty.mul(D(l.unitPrice)));
  const discount = round2(D(l.discount ?? 0));
  if (discount.gt(gross)) throw new Error('Line discount cannot exceed line amount');
  const taxable = gross.sub(discount);
  const taxAmount = round2(taxable.mul(D(l.taxRate ?? 0)).div(100));
  return { gross, discount, taxable, taxAmount, lineTotal: taxable.add(taxAmount) };
}

export function computeTotals(lines: LineInput[]) {
  let subtotal = ZERO;
  let discountTotal = ZERO;
  let taxTotal = ZERO;
  for (const l of lines) {
    const c = computeLine(l);
    subtotal = subtotal.add(c.gross);
    discountTotal = discountTotal.add(c.discount);
    taxTotal = taxTotal.add(c.taxAmount);
  }
  const total = subtotal.sub(discountTotal).add(taxTotal);
  return { subtotal, discountTotal, taxTotal, total };
}

/** Convert a major-unit decimal into provider minor units (e.g. paise, cents). */
export function toMinor(amount: Prisma.Decimal.Value, decimals = 2): number {
  return D(amount).mul(D(10).pow(decimals)).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toNumber();
}
export function fromMinor(minor: number, decimals = 2): Prisma.Decimal {
  return D(minor).div(D(10).pow(decimals));
}

type InvoiceAmounts = { total: Prisma.Decimal; amountPaid: Prisma.Decimal; amountRefunded: Prisma.Decimal; status: string; dueDate: Date | null };

/** Derive invoice status from amounts (single source of truth). */
export function deriveInvoiceStatus(i: InvoiceAmounts, now = new Date()) {
  if (i.status === 'VOID' || i.status === 'DRAFT') return i.status;
  if (i.amountRefunded.gt(0)) return i.amountRefunded.gte(i.amountPaid) ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
  if (i.amountPaid.gte(i.total) && i.total.gt(0)) return 'PAID';
  if (i.amountPaid.gt(0)) return 'PARTIALLY_PAID';
  if (i.dueDate && i.dueDate < startOfDayUtc(now)) return 'OVERDUE';
  return 'ISSUED';
}

export function balanceDue(total: Prisma.Decimal, amountPaid: Prisma.Decimal) {
  const b = total.sub(amountPaid);
  return b.lt(0) ? ZERO : b;
}

export function startOfDayUtc(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/** Indian financial year label (April–March), e.g. 2026-27. */
export function fiscalYear(d: Date) {
  const y = d.getUTCFullYear();
  const start = d.getUTCMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}
