import PDFDocument from 'pdfkit';
import type { Invoice, InvoiceItem } from '@tsr/db';

type Party = { name?: string | null; legalName?: string | null; addressLine1?: string | null; addressLine2?: string | null; city?: string | null; state?: string | null; postalCode?: string | null; countryCode?: string | null; gstin?: string | null; email?: string | null; phone?: string | null };

const money = (v: unknown, currency: string) => `${currency} ${Number(v ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const date = (d?: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '—');

/** Render an invoice PDF from the immutable seller/billing snapshots captured at issue time. */
export function renderInvoicePdf(invoice: Invoice & { items: InvoiceItem[] }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Invoice ${invoice.invoiceNumber ?? 'DRAFT'}`, Author: 'The SEO Rush' } });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const seller = (invoice.sellerSnapshot ?? {}) as Party;
    const buyer = (invoice.billingSnapshot ?? {}) as Party;
    const cur = invoice.currencyCode;

    doc.rect(0, 0, doc.page.width, 90).fill('#071426');
    doc.fillColor('#F8FAFC').fontSize(20).font('Helvetica-Bold').text('The SEO ', 48, 34, { continued: true }).fillColor('#00C2FF').text('Rush');
    doc.fillColor('#F8FAFC').fontSize(10).font('Helvetica').text(invoice.status === 'DRAFT' ? 'DRAFT — NOT A TAX INVOICE' : 'TAX INVOICE', 48, 40, { align: 'right' });
    doc.fillColor('#0f172a');

    const addr = (p: Party) =>
      [p.legalName || p.name, p.addressLine1, p.addressLine2, [p.city, p.state, p.postalCode].filter(Boolean).join(', '), p.countryCode, p.gstin ? `GSTIN: ${p.gstin}` : null, p.email]
        .filter(Boolean)
        .join('\n');

    doc.fontSize(9).font('Helvetica-Bold').text('From', 48, 115).font('Helvetica').text(addr(seller) || '—', 48, 128, { width: 240 });
    doc.font('Helvetica-Bold').text('Bill to', 310, 115).font('Helvetica').text(addr(buyer) || '—', 310, 128, { width: 240 });

    const metaY = 220;
    const meta: [string, string][] = [
      ['Invoice #', invoice.invoiceNumber ?? 'DRAFT'],
      ['Issue date', date(invoice.issueDate)],
      ['Due date', date(invoice.dueDate)],
      ['Place of supply', invoice.placeOfSupply ?? '—'],
      ['Status', invoice.status.replace(/_/g, ' ')],
    ];
    meta.forEach(([k, v], i) => {
      doc.font('Helvetica-Bold').text(k, 48 + i * 104, metaY, { width: 100 });
      doc.font('Helvetica').text(v, 48 + i * 104, metaY + 13, { width: 100 });
    });

    // Items table
    let y = 270;
    const cols = [48, 300, 345, 410, 460];
    doc.rect(48, y - 6, doc.page.width - 96, 20).fill('#E2E8F0').fillColor('#0f172a');
    doc.font('Helvetica-Bold').fontSize(9);
    ['Description', 'Qty', 'Rate', 'Tax', 'Amount'].forEach((h, i) => doc.text(h, cols[i], y, { width: i === 0 ? 245 : 80, align: i === 0 ? 'left' : 'right' }));
    y += 22;
    doc.font('Helvetica');
    for (const item of invoice.items) {
      const h = Math.max(doc.heightOfString(item.description, { width: 245 }), 12);
      if (y + h > doc.page.height - 160) {
        doc.addPage();
        y = 60;
      }
      doc.text(`${item.description}${item.sacCode ? `\nSAC: ${item.sacCode}` : ''}`, cols[0], y, { width: 245 });
      doc.text(String(Number(item.quantity)), cols[1], y, { width: 40, align: 'right' });
      doc.text(Number(item.unitPrice).toFixed(2), cols[2], y, { width: 60, align: 'right' });
      doc.text(`${Number(item.taxRate)}%`, cols[3], y, { width: 45, align: 'right' });
      doc.text(Number(item.lineTotal).toFixed(2), cols[4], y, { width: 87, align: 'right' });
      y += h + (item.sacCode ? 14 : 8);
      doc.moveTo(48, y - 4).lineTo(doc.page.width - 48, y - 4).strokeColor('#E2E8F0').stroke();
    }

    // GST split (intra-state GST shown as CGST + SGST halves)
    const gstLines = invoice.items.filter((i) => i.taxType === 'GST');
    const gstTax = gstLines.reduce((s, i) => s + Number(i.taxAmount), 0);
    const igstTax = invoice.items.filter((i) => i.taxType === 'IGST').reduce((s, i) => s + Number(i.taxAmount), 0);
    const otherTax = Number(invoice.taxTotal) - gstTax - igstTax;

    const totals: [string, string][] = [
      ['Subtotal', money(invoice.subtotal, cur)],
      ...(Number(invoice.discountTotal) ? [['Discount', `- ${money(invoice.discountTotal, cur)}`] as [string, string]] : []),
      ...(gstTax ? ([['CGST', money(gstTax / 2, cur)], ['SGST', money(gstTax / 2, cur)]] as [string, string][]) : []),
      ...(igstTax ? [['IGST', money(igstTax, cur)] as [string, string]] : []),
      ...(otherTax > 0.004 ? [['Tax', money(otherTax, cur)] as [string, string]] : []),
      ['Total', money(invoice.total, cur)],
      ['Paid', money(invoice.amountPaid, cur)],
      ...(Number(invoice.amountRefunded) ? [['Refunded', money(invoice.amountRefunded, cur)] as [string, string]] : []),
      ['Balance due', money(invoice.balanceDue, cur)],
    ];
    y += 10;
    for (const [k, v] of totals) {
      const bold = k === 'Total' || k === 'Balance due';
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').text(k, 330, y, { width: 110 }).text(v, 440, y, { width: 107, align: 'right' });
      y += 16;
    }

    if (invoice.notes || invoice.terms) {
      y += 12;
      doc.font('Helvetica-Bold').text('Notes & terms', 48, y);
      doc.font('Helvetica').text([invoice.notes, invoice.terms].filter(Boolean).join('\n\n'), 48, y + 13, { width: doc.page.width - 96 });
    }
    doc.fontSize(8).fillColor('#64748b').text('This is a computer-generated invoice.', 48, doc.page.height - 60, { align: 'center', width: doc.page.width - 96 });
    doc.end();
  });
}
