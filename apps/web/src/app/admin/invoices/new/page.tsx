'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CURRENCY_OPTIONS, useClientOptions, useProjectOptions } from '@/components/dashboard/lookups';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ApiError, apiGet, apiPatch, apiPost } from '@/lib/api-client';
import { formatMoney } from '@/lib/utils';
import type { InvoiceDetail } from '@/components/dashboard/invoice-view';

type Item = { description: string; sacCode: string; quantity: string; unitPrice: string; discount: string; taxRateId: string };
const blank: Item = { description: '', sacCode: '998365', quantity: '1', unitPrice: '', discount: '', taxRateId: '' };
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Invoice builder. Totals shown here are previews; the API recalculates authoritatively. */
function Builder() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get('edit');
  const clients = useClientOptions();
  const taxes = useApi<Paged<{ id: number; name: string; rate: string; isActive: boolean }>>('/admin/tax-rates', { pageSize: 50 });
  const [h, setH] = useState({ clientId: params.get('client') ?? '', projectId: '', currencyCode: 'INR', dueDate: new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10), placeOfSupply: '', notes: '', terms: '' });
  const projects = useProjectOptions(h.clientId || undefined);
  const [items, setItems] = useState<Item[]>([{ ...blank }]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!editId) return;
    apiGet<InvoiceDetail>(`/invoices/${editId}`).then((inv) => {
      setH({ clientId: inv.client.publicId, projectId: inv.project?.publicId ?? '', currencyCode: inv.currencyCode, dueDate: inv.dueDate?.slice(0, 10) ?? '', placeOfSupply: inv.placeOfSupply ?? '', notes: inv.notes ?? '', terms: inv.terms ?? '' });
      setItems(inv.items.map((i) => ({ description: i.description, sacCode: i.sacCode ?? '', quantity: String(Number(i.quantity)), unitPrice: String(Number(i.unitPrice)), discount: Number(i.discount) ? String(Number(i.discount)) : '', taxRateId: '' })));
      toast.info('Re-select tax rates for each line before saving');
    }).catch(() => toast.error('Could not load draft'));
  }, [editId]);

  const taxById = useMemo(() => new Map((taxes.data?.data ?? []).map((t) => [String(t.id), Number(t.rate)])), [taxes.data]);
  const totals = items.reduce((acc, i) => {
    const gross = r2(Number(i.quantity || 0) * Number(i.unitPrice || 0));
    const taxable = gross - Number(i.discount || 0);
    const tax = r2((taxable * (taxById.get(i.taxRateId) ?? 0)) / 100);
    return { sub: acc.sub + gross, disc: acc.disc + Number(i.discount || 0), tax: acc.tax + tax };
  }, { sub: 0, disc: 0, tax: 0 });

  const save = async () => {
    if (!h.clientId) return toast.error('Choose a client');
    if (items.some((i) => !i.description || !i.unitPrice)) return toast.error('Every line needs a description and price');
    setBusy(true);
    const body = {
      ...(editId ? {} : { clientId: h.clientId }),
      projectId: h.projectId || null, currencyCode: h.currencyCode, dueDate: new Date(h.dueDate).toISOString(), placeOfSupply: h.placeOfSupply || null, notes: h.notes || null, terms: h.terms || null,
      items: items.map((i) => ({ description: i.description, sacCode: i.sacCode || null, quantity: Number(i.quantity), unitPrice: Number(i.unitPrice), discount: i.discount ? Number(i.discount) : undefined, taxRateId: i.taxRateId ? Number(i.taxRateId) : null })),
    };
    try {
      const inv = editId ? await apiPatch<{ publicId: string }>(`/invoices/${editId}`, body) : await apiPost<{ publicId: string }>('/invoices', body);
      toast.success('Draft saved');
      router.push(`/admin/invoices/${inv.publicId}`);
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Save failed'); } finally { setBusy(false); }
  };
  const setItem = (i: number, k: keyof Item, v: string) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));

  return (
    <>
      <PageHeader title={editId ? 'Edit draft invoice' : 'New invoice'} description="Saved as a draft. Issue it from the invoice page to assign a number." actions={<Button onClick={save} loading={busy}>Save draft</Button>} />
      <Card>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-3">
          <Field label="Client" htmlFor="i-client" required><Select id="i-client" value={h.clientId} disabled={!!editId} onChange={(e) => setH({ ...h, clientId: e.target.value, projectId: '' })}><option value="">Select…</option>{clients.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
          <Field label="Project" htmlFor="i-proj"><Select id="i-proj" value={h.projectId} onChange={(e) => setH({ ...h, projectId: e.target.value })}><option value="">None</option>{projects.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select></Field>
          <Field label="Currency" htmlFor="i-cur"><Select id="i-cur" value={h.currencyCode} onChange={(e) => setH({ ...h, currencyCode: e.target.value })}>{CURRENCY_OPTIONS.map((c) => <option key={c.value}>{c.value}</option>)}</Select></Field>
          <Field label="Due date" htmlFor="i-due" required><Input id="i-due" type="date" value={h.dueDate} onChange={(e) => setH({ ...h, dueDate: e.target.value })} /></Field>
          <Field label="Place of supply" htmlFor="i-pos" hint="State for GST (defaults to client state)"><Input id="i-pos" value={h.placeOfSupply} onChange={(e) => setH({ ...h, placeOfSupply: e.target.value })} /></Field>
        </CardContent>
      </Card>
      <Card className="mt-6">
        <CardHeader className="flex-row items-center justify-between"><CardTitle>Line items</CardTitle><Button variant="outline" size="sm" onClick={() => setItems([...items, { ...blank }])}><Plus />Add line</Button></CardHeader>
        <CardContent className="space-y-3">
          {items.map((it, i) => (
            <div key={i} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-[2fr_6rem_5rem_7rem_6rem_10rem_auto]">
              <Input aria-label="Description" placeholder="Description" value={it.description} onChange={(e) => setItem(i, 'description', e.target.value)} />
              <Input aria-label="SAC code" placeholder="SAC" value={it.sacCode} onChange={(e) => setItem(i, 'sacCode', e.target.value)} />
              <Input aria-label="Quantity" type="number" min="0" step="0.001" value={it.quantity} onChange={(e) => setItem(i, 'quantity', e.target.value)} />
              <Input aria-label="Unit price" type="number" step="0.01" placeholder="Rate" value={it.unitPrice} onChange={(e) => setItem(i, 'unitPrice', e.target.value)} />
              <Input aria-label="Discount" type="number" step="0.01" placeholder="Disc." value={it.discount} onChange={(e) => setItem(i, 'discount', e.target.value)} />
              <Select aria-label="Tax" value={it.taxRateId} onChange={(e) => setItem(i, 'taxRateId', e.target.value)}><option value="">No tax</option>{taxes.data?.data.filter((t) => t.isActive).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
              <Button variant="ghost" size="icon" aria-label="Remove line" disabled={items.length === 1} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 className="text-danger" /></Button>
            </div>
          ))}
          <dl className="ml-auto max-w-xs space-y-1 pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-muted-foreground">Subtotal</dt><dd>{formatMoney(totals.sub, h.currencyCode)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Discount</dt><dd>-{formatMoney(totals.disc, h.currencyCode)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted-foreground">Tax</dt><dd>{formatMoney(totals.tax, h.currencyCode)}</dd></div>
            <div className="flex justify-between text-base font-bold"><dt>Total (preview)</dt><dd>{formatMoney(totals.sub - totals.disc + totals.tax, h.currencyCode)}</dd></div>
          </dl>
        </CardContent>
      </Card>
      <Card className="mt-6"><CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
        <Field label="Notes" htmlFor="i-notes"><Textarea id="i-notes" value={h.notes} onChange={(e) => setH({ ...h, notes: e.target.value })} /></Field>
        <Field label="Terms" htmlFor="i-terms" hint="Defaults to the invoice terms setting"><Textarea id="i-terms" value={h.terms} onChange={(e) => setH({ ...h, terms: e.target.value })} /></Field>
      </CardContent></Card>
    </>
  );
}

export default function NewInvoicePage() {
  return <Suspense><Builder /></Suspense>;
}
