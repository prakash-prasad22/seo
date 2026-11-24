'use client';

import { PAYOUT_METHODS, PAYOUT_STATUSES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { useFreelancerOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/overlays';
import { apiPost, errorMessage } from '@/lib/api-client';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; amount: string; currencyCode: string; status: string; method: string; transactionReference: string | null; paidAt: string | null; createdAt: string; freelancer: { user: { fullName: string } }; items: { assignment: { title: string } }[]; [k: string]: unknown };

export default function PayoutsPage() {
  const can = useCan();
  return (
    <>
      <PageHeader title="Freelancer payouts" description="Create → approve (different person) → mark paid with the bank/UPI reference. Payouts are recorded manually; no automatic escrow." actions={can('payout.manage') && <NewPayout />} />
      <DataTable<Row>
        endpoint="/payouts"
        rowHref={(r) => `/admin/payouts/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(PAYOUT_STATUSES, humanize) }]}
        columns={[
          { key: 'freelancer', header: 'Freelancer', render: (r) => <span className="font-medium">{r.freelancer.user.fullName}</span> },
          { key: 'items', header: 'For', hideOnMobile: true, render: (r) => <span className="line-clamp-1 text-xs">{r.items.map((i) => i.assignment.title).join(', ')}</span> },
          { key: 'amount', header: 'Amount', render: (r) => formatMoney(r.amount, r.currencyCode) },
          { key: 'method', header: 'Method', hideOnMobile: true, render: (r) => humanize(r.method) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'paidAt', header: 'Paid', hideOnMobile: true, render: (r) => formatDate(r.paidAt) },
        ]}
      />
    </>
  );
}

type AssignmentOpt = { publicId: string; title: string; agreedAmount: string; currencyCode: string; status: string; freelancer: { publicId: string } };

function NewPayout() {
  const router = useRouter();
  const freelancers = useFreelancerOptions();
  const [open, setOpen] = useState(false);
  const [freelancerId, setFreelancerId] = useState('');
  const [method, setMethod] = useState('BANK_TRANSFER');
  const [notes, setNotes] = useState('');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const { data } = useApi<Paged<AssignmentOpt>>(freelancerId ? '/assignments' : null, { freelancerId, status: 'COMPLETED', pageSize: 100 });
  const submit = async () => {
    const items = Object.entries(amounts).filter(([, v]) => Number(v) > 0).map(([assignmentId, amount]) => ({ assignmentId, amount: Number(amount) }));
    if (!items.length) return toast.error('Enter an amount for at least one completed assignment');
    setBusy(true);
    try {
      const p = await apiPost<{ publicId: string }>('/payouts', { freelancerId, method, notes: notes || undefined, items });
      setOpen(false);
      router.push(`/admin/payouts/${p.publicId}`);
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><Plus />New payout</Button></DialogTrigger>
      <DialogContent title="Create payout" description="Only completed assignments are eligible. Amounts cannot exceed the agreed amount." wide>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Freelancer" htmlFor="po-f"><Select id="po-f" value={freelancerId} onChange={(e) => { setFreelancerId(e.target.value); setAmounts({}); }}><option value="">Select…</option>{freelancers.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</Select></Field>
            <Field label="Method" htmlFor="po-m"><Select id="po-m" value={method} onChange={(e) => setMethod(e.target.value)}>{PAYOUT_METHODS.map((m) => <option key={m} value={m}>{humanize(m)}</option>)}</Select></Field>
          </div>
          {freelancerId && (
            <ul className="space-y-2">
              {(data?.data ?? []).map((a) => (
                <li key={a.publicId} className="grid grid-cols-[1fr_9rem] items-center gap-3 rounded-lg border border-border p-3 text-sm">
                  <span><span className="font-medium">{a.title}</span><span className="block text-xs text-muted-foreground">Agreed {formatMoney(a.agreedAmount, a.currencyCode)}</span></span>
                  <Input type="number" step="0.01" aria-label={`Amount for ${a.title}`} placeholder="Amount" value={amounts[a.publicId] ?? ''} onChange={(e) => setAmounts({ ...amounts, [a.publicId]: e.target.value })} />
                </li>
              ))}
              {data && !data.data.length && <li className="text-sm text-muted-foreground">No completed assignments for this freelancer.</li>}
            </ul>
          )}
          <Field label="Notes" htmlFor="po-n"><Textarea id="po-n" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          <div className="flex justify-end"><Button onClick={submit} loading={busy} disabled={!freelancerId}>Create payout</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
