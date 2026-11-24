'use client';

import { PAYOUT_METHODS } from '@tsr/shared';
import { Eye } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { FormDialog, opts } from '@/components/dashboard/form-dialog';
import { useCan } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { apiGet, apiPost } from '@/lib/api-client';
import { formatDateTime, formatMoney, humanize } from '@/lib/utils';

interface Payout { publicId: string; amount: string; currencyCode: string; status: string; method: string; transactionReference: string | null; notes: string | null; failureReason: string | null; approvedAt: string | null; paidAt: string | null; createdAt: string; freelancer: { publicId: string; user: { fullName: string; email: string } }; items: { id: number; amount: string; assignment: { publicId: string; title: string; agreedAmount: string } }[] }

export default function PayoutDetailPage() {
  const { id } = useParams<{ id: string }>();
  const can = useCan();
  const { data: p, error, setData } = useApi<Payout>(`/payouts/${id}`);
  const [dest, setDest] = useState<Record<string, string> | null | undefined>(undefined);
  if (error) return <ErrorBlock message={error.message} />;
  if (!p) return <LoadingBlock />;
  return (
    <>
      <PageHeader
        title={`Payout to ${p.freelancer.user.fullName}`}
        description={<span className="flex items-center gap-2"><StatusBadge status={p.status} />{formatMoney(p.amount, p.currencyCode)} · {humanize(p.method)}</span>}
        actions={
          <>
            {can('payout.approve') && p.status === 'PENDING' && <ConfirmAction variant="primary" label="Approve" title="Approve payout?" description="Approval must be done by someone other than the creator." onConfirm={async () => setData(await apiPost<Payout>(`/payouts/${id}/approve`))} />}
            {can('payout.approve') && p.status === 'APPROVED' && (
              <FormDialog trigger="Mark as paid" title="Confirm payment sent" description="Enter the bank/UPI transaction reference after verifying the transfer succeeded." initial={{ method: p.method }} fields={[{ name: 'transactionReference', label: 'Transaction reference (UTR)', required: true }, { name: 'paidAt', label: 'Paid on', type: 'date' }, { name: 'method', label: 'Method', type: 'select', options: opts(PAYOUT_METHODS, humanize) }]} onSubmit={async (v) => setData(await apiPost<Payout>(`/payouts/${id}/mark-paid`, v))} submitLabel="Mark paid" />
            )}
            {can('payout.approve') && p.status === 'APPROVED' && <ConfirmAction variant="danger" label="Mark failed" title="Mark payout as failed" reason={{ label: 'Reason', required: true }} onConfirm={async (reason) => setData(await apiPost<Payout>(`/payouts/${id}/mark-failed`, { reason }))} />}
            {can('payout.manage') && ['PENDING', 'APPROVED'].includes(p.status) && <ConfirmAction label="Cancel" title="Cancel payout" reason={{ label: 'Reason', required: true }} onConfirm={async (reason) => setData(await apiPost<Payout>(`/payouts/${id}/cancel`, { reason }))} />}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent><KeyValues items={[['Freelancer', <Link key="f" href={`/admin/freelancers/${p.freelancer.publicId}`} className="text-primary-strong hover:underline">{p.freelancer.user.fullName}</Link>], ['Email', p.freelancer.user.email], ['Created', formatDateTime(p.createdAt)], ['Approved', formatDateTime(p.approvedAt)], ['Paid', formatDateTime(p.paidAt)], ['Reference', p.transactionReference], ['Notes', p.notes], ...(p.failureReason ? [['Reason', p.failureReason] as [string, string]] : [])]} /></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Payout destination</CardTitle>
            {can('payout.approve') && dest === undefined && <Button variant="outline" size="sm" onClick={() => withToast(async () => setDest((await apiGet<{ details: Record<string, string> | null }>(`/payouts/${id}/destination`)).details), 'Access logged in audit trail')}><Eye />Reveal</Button>}
          </CardHeader>
          <CardContent>
            {dest === undefined ? <p className="text-sm text-muted-foreground">Bank/UPI details are encrypted at rest. Revealing them is recorded in the audit log.</p> : dest === null ? <p className="text-sm text-warning">The freelancer has not provided payout details.</p> : <KeyValues items={Object.entries(dest).map(([k, v]) => [humanize(k), v])} />}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Line items</CardTitle></CardHeader>
          <CardContent><ul className="divide-y divide-border">{p.items.map((i) => <li key={i.id} className="flex items-center justify-between py-3 text-sm"><Link href={`/admin/assignments/${i.assignment.publicId}`} className="hover:text-primary-strong">{i.assignment.title}</Link><span>{formatMoney(i.amount, p.currencyCode)} <span className="text-xs text-muted-foreground">of {formatMoney(i.assignment.agreedAmount, p.currencyCode)}</span></span></li>)}</ul></CardContent>
        </Card>
      </div>
    </>
  );
}
