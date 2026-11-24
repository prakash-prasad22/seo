import { computeLine, computeTotals, D, deriveInvoiceStatus, fiscalYear, fromMinor, toMinor } from './money';

describe('money', () => {
  it('computes line totals with decimal precision and GST', () => {
    const l = computeLine({ quantity: 3, unitPrice: '333.33', discount: '0.99', taxRate: 18 });
    expect(l.gross.toFixed(2)).toBe('999.99');
    expect(l.taxable.toFixed(2)).toBe('999.00');
    expect(l.taxAmount.toFixed(2)).toBe('179.82');
    expect(l.lineTotal.toFixed(2)).toBe('1178.82');
  });

  it('rejects discounts larger than the line', () => {
    expect(() => computeLine({ quantity: 1, unitPrice: 10, discount: 11 })).toThrow();
  });

  it('avoids floating point drift (0.1 + 0.2)', () => {
    const t = computeTotals([{ quantity: 1, unitPrice: '0.1' }, { quantity: 1, unitPrice: '0.2' }]);
    expect(t.total.toFixed(2)).toBe('0.30');
  });

  it('converts to and from minor units', () => {
    expect(toMinor('1234.565', 2)).toBe(123457);
    expect(fromMinor(123457, 2).toFixed(2)).toBe('1234.57');
  });

  it('derives invoice status from amounts', () => {
    const base = { total: D(100), amountPaid: D(0), amountRefunded: D(0), status: 'ISSUED', dueDate: new Date(Date.now() + 864e5) };
    expect(deriveInvoiceStatus(base)).toBe('ISSUED');
    expect(deriveInvoiceStatus({ ...base, amountPaid: D(40) })).toBe('PARTIALLY_PAID');
    expect(deriveInvoiceStatus({ ...base, amountPaid: D(100) })).toBe('PAID');
    expect(deriveInvoiceStatus({ ...base, amountPaid: D(100), amountRefunded: D(10) })).toBe('PARTIALLY_REFUNDED');
    expect(deriveInvoiceStatus({ ...base, amountPaid: D(100), amountRefunded: D(100) })).toBe('REFUNDED');
    expect(deriveInvoiceStatus({ ...base, dueDate: new Date('2020-01-01') })).toBe('OVERDUE');
    expect(deriveInvoiceStatus({ ...base, status: 'VOID' })).toBe('VOID');
  });

  it('labels Indian fiscal years (April–March)', () => {
    expect(fiscalYear(new Date('2026-03-31T12:00:00Z'))).toBe('2025-26');
    expect(fiscalYear(new Date('2026-04-01T00:00:00Z'))).toBe('2026-27');
  });
});
