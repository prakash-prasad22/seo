'use client';

import { CreditCard, Download, Send } from 'lucide-react';
import Script from 'next/script';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FormDialog, opts } from './form-dialog';
import { useApi } from './use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader, withToast } from './widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { api, apiPost, errorMessage } from '@/lib/api-client';
import { formatDate, formatDateTime, formatMoney, humanize } from '@/lib/utils';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (ev: string, cb: (r: unknown) => void) => void };
  }
}

export interface InvoiceDetail {
  publicId: string; invoiceNumber: string | null; status: string; currencyCode: string; issueDate: string | null; dueDate: string | null; placeOfSupply: string | null; notes: string | null; terms: string | null;
  subtotal: string; discountTotal: string; taxTotal: string; total: string; amountPaid: string; amountRefunded: string; balanceDue: string; voidReason: string | null;
  client: { publicId: string; companyName: string; email: string }; project: { publicId: string; name: string } | null;
  items: { id: number; description: string; sacCode: string | null; quantity: string; unitPrice: string; discount: string; taxName: string | null; taxRate: string; taxAmount: string; lineTotal: string }[];
  statusHistory?: { id: number; fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }[];
  payments: { publicId: string; provider: string; providerPaymentId: string; amount: string; amountRefunded: string; currencyCode: string; status: string; method: string | null; capturedAt: string | null; verificationSource: string }[];
}

async function downloadPdf(id: string, number: string | null) {
  try {
    const blob = await api<Blob>('GET', `/invoices/${id}/pdf`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(number ?? 'invoice').replace(/\//g, '-')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    toast.error(errorMessage(e));
  }
}

export function InvoiceView({ id, mode }: { id: string; mode: 'admin' | 'client' }) {
  const { data: inv, error, setData, reload } = useApi<InvoiceDetail>(`/invoices/${id}`);
  const params = useSearchParams();
  useEffect(() => {
    const p = params.get('payment');
    if (p === 'processing') toast.info('Payment received by the gateway — confirmation usually takes a few seconds. This page will update once verified.');
    if (p === 'cancelled') toast.warning('Payment was cancelled.');
    if (p === 'processing') {
      const t = setInterval(() => void reload(), 5000);
      setTimeout(() => clearInterval(t), 60_000);
      return () => clearInterval(t);
    }
  }, [params, reload]);
  if (error) return <ErrorBlock message={error.message} />;
  if (!inv) return <LoadingBlock />;
  const payable = ['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status) && Number(inv.balanceDue) > 0;
  const money = (v: string | number) => formatMoney(v, inv.currencyCode);

  return (
    <>
      <PageHeader
        title={inv.invoiceNumber ?? 'Draft invoice'}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={inv.status} />{inv.client.companyName}{inv.project && <> · {inv.project.name}</>}</span>}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => downloadPdf(id, inv.invoiceNumber)}><Download />PDF</Button>
            {mode === 'client' && payable && <PayButton invoice={inv} onPaid={() => reload()} />}
            {mode === 'admin' && inv.status === 'DRAFT' && <Button asChild variant="outline" size="sm"><a href={`/admin/invoices/new?edit=${id}`}>Edit draft</a></Button>}
            {mode === 'admin' && inv.status === 'DRAFT' && <ConfirmAction variant="primary" icon={<Send />} label="Issue invoice" title="Issue this invoice?" description="A sequential invoice number is assigned and the invoice becomes immutable. Client contacts are notified." onConfirm={async () => setData(await apiPost<InvoiceDetail>(`/invoices/${id}/issue`))} />}
            {mode === 'admin' && payable && (
              <FormDialog trigger="Record payment" triggerVariant="outline" title="Record a verified manual payment" description="Only record payments you have confirmed on the bank statement / UPI app." initial={{ amount: inv.balanceDue, method: 'BANK_TRANSFER' }} fields={[
                { name: 'amount', label: `Amount (${inv.currencyCode})`, type: 'money', required: true }, { name: 'method', label: 'Method', type: 'select', options: opts(['BANK_TRANSFER', 'UPI', 'CHEQUE', 'CASH', 'OTHER'], humanize), required: true },
                { name: 'reference', label: 'Transaction reference (UTR / cheque no.)', required: true }, { name: 'paidAt', label: 'Payment date', type: 'date' }, { name: 'note', label: 'Note', type: 'textarea' },
              ]} onSubmit={async (v) => { await apiPost('/payments/manual', { ...v, invoiceId: id }); toast.success('Payment recorded'); await reload(); }} />
            )}
            {mode === 'admin' && !['VOID', 'DRAFT'].includes(inv.status) && Number(inv.amountPaid) === 0 && <ConfirmAction variant="danger" label="Void" title="Void this invoice?" reason={{ label: 'Reason', required: true }} onConfirm={async (reason) => setData(await apiPost<InvoiceDetail>(`/invoices/${id}/void`, { reason }))} />}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardContent className="overflow-x-auto pt-5">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground"><tr><th className="py-2">Description</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Tax</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {inv.items.map((i) => (
                  <tr key={i.id} className="border-t border-border align-top">
                    <td className="py-3"><span className="font-medium">{i.description}</span>{i.sacCode && <span className="block text-xs text-muted-foreground">SAC {i.sacCode}</span>}{Number(i.discount) > 0 && <span className="block text-xs text-muted-foreground">Discount {money(i.discount)}</span>}</td>
                    <td className="py-3 text-right">{Number(i.quantity)}</td>
                    <td className="py-3 text-right">{money(i.unitPrice)}</td>
                    <td className="py-3 text-right">{Number(i.taxRate) ? `${Number(i.taxRate)}%` : '—'}</td>
                    <td className="py-3 text-right font-medium">{money(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="ml-auto mt-4 max-w-xs space-y-1.5 border-t border-border pt-4 text-sm">
              {[['Subtotal', inv.subtotal], ...(Number(inv.discountTotal) ? [['Discount', `-${inv.discountTotal}`]] : []), ['Tax', inv.taxTotal]].map(([k, val]) => <div key={k} className="flex justify-between"><dt className="text-muted-foreground">{k}</dt><dd>{money(val)}</dd></div>)}
              <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{money(inv.total)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Paid</dt><dd>{money(inv.amountPaid)}</dd></div>
              {Number(inv.amountRefunded) > 0 && <div className="flex justify-between"><dt className="text-muted-foreground">Refunded</dt><dd>{money(inv.amountRefunded)}</dd></div>}
              <div className="flex justify-between font-semibold text-primary-strong"><dt>Balance due</dt><dd>{money(inv.balanceDue)}</dd></div>
            </dl>
            {(inv.notes || inv.terms) && <p className="mt-6 whitespace-pre-wrap border-t border-border pt-4 text-xs text-muted-foreground">{[inv.notes, inv.terms].filter(Boolean).join('\n\n')}</p>}
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card><CardContent className="pt-5"><KeyValues className="sm:grid-cols-1" items={[['Issue date', formatDate(inv.issueDate)], ['Due date', formatDate(inv.dueDate)], ['Currency', inv.currencyCode], ['Place of supply', inv.placeOfSupply], ...(inv.voidReason ? [['Void reason', inv.voidReason] as [string, string]] : [])]} /></CardContent></Card>
          <Card>
            <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
            <CardContent>
              {inv.payments.length ? (
                <ul className="space-y-3 text-sm">
                  {inv.payments.map((p) => (
                    <li key={p.publicId} className="rounded-lg border border-border p-3">
                      <div className="flex items-center justify-between"><span className="font-semibold">{formatMoney(p.amount, p.currencyCode)}</span><StatusBadge status={p.status} /></div>
                      <p className="mt-1 text-xs text-muted-foreground">{humanize(p.provider)} · {p.method ? humanize(p.method) : ''} · {formatDateTime(p.capturedAt)}</p>
                      {mode === 'admin' && <p className="truncate text-xs text-muted-foreground">Ref {p.providerPaymentId} · verified via {humanize(p.verificationSource)}</p>}
                      {Number(p.amountRefunded) > 0 && <p className="text-xs text-danger">Refunded {formatMoney(p.amountRefunded, p.currencyCode)}</p>}
                      {mode === 'admin' && ['CAPTURED', 'PARTIALLY_REFUNDED'].includes(p.status) && (
                        <FormDialog trigger="Refund" triggerVariant="ghost" title="Issue refund" description={p.provider === 'MANUAL' ? 'Manual refunds are recorded immediately — make the transfer yourself.' : 'The refund is sent to the payment gateway; the ledger updates once the gateway confirms.'} fields={[{ name: 'amount', label: `Amount (${p.currencyCode})`, type: 'money', required: true }, { name: 'reason', label: 'Reason', type: 'textarea', required: true }]} onSubmit={async (v) => { await withToast(() => apiPost(`/payments/${p.publicId}/refunds`, v), 'Refund submitted'); await reload(); }} />
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted-foreground">No payments yet.</p>}
            </CardContent>
          </Card>
          {mode === 'admin' && inv.statusHistory && (
            <Card><CardHeader><CardTitle>History</CardTitle></CardHeader><CardContent><ol className="space-y-2 text-sm">{inv.statusHistory.map((h) => <li key={h.id}><span className="font-medium">{humanize(h.toStatus)}</span> <span className="text-xs text-muted-foreground">{formatDateTime(h.createdAt)}</span>{h.note && <p className="text-xs text-muted-foreground">{h.note}</p>}</li>)}</ol></CardContent></Card>
          )}
        </div>
      </div>
    </>
  );
}

interface OrderResponse { id: string; provider: 'RAZORPAY' | 'STRIPE'; checkoutUrl?: string; razorpay?: { keyId: string; orderId: string; amount: number; currency: string; name: string; description: string; prefill: Record<string, string> } }

/**
 * Online payment. The order (amount) is created server-side; success is only
 * recorded after server-side signature verification / verified webhooks.
 */
function PayButton({ invoice, onPaid }: { invoice: InvoiceDetail; onPaid: () => void }) {
  const [busy, setBusy] = useState(false);
  const [rzpReady, setRzpReady] = useState(false);
  const pay = async () => {
    setBusy(true);
    try {
      const order = await api<OrderResponse>('POST', `/payments/invoices/${invoice.publicId}/order`, { body: {}, headers: { 'Idempotency-Key': `${invoice.publicId}:${invoice.balanceDue}` } });
      if (order.provider === 'STRIPE' && order.checkoutUrl) {
        window.location.href = order.checkoutUrl;
        return;
      }
      if (order.provider === 'RAZORPAY' && order.razorpay) {
        if (!window.Razorpay || !rzpReady) throw new Error('Payment window is still loading. Please try again.');
        const rzp = new window.Razorpay({
          key: order.razorpay.keyId,
          order_id: order.razorpay.orderId,
          amount: order.razorpay.amount,
          currency: order.razorpay.currency,
          name: order.razorpay.name,
          description: order.razorpay.description,
          prefill: order.razorpay.prefill,
          theme: { color: '#6246EA' },
          handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              const r = await apiPost<{ status: string; message?: string }>('/payments/razorpay/verify', resp);
              toast.success(r.status === 'paid' ? 'Payment verified — thank you!' : r.message ?? 'Payment is being confirmed');
              onPaid();
            } catch (e) {
              toast.error(errorMessage(e));
            }
          },
          modal: { ondismiss: () => setBusy(false) },
        });
        rzp.on('payment.failed', () => toast.error('Payment failed. No amount was recorded.'));
        rzp.open();
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {invoice.currencyCode === 'INR' && <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" onReady={() => setRzpReady(true)} />}
      <Button onClick={pay} loading={busy}><CreditCard />Pay {formatMoney(invoice.balanceDue, invoice.currencyCode)}</Button>
    </>
  );
}
