'use client';

import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; amount: string; currencyCode: string; status: string; method: string; transactionReference: string | null; paidAt: string | null; createdAt: string; items: { assignment: { title: string } }[]; [k: string]: unknown };

export default function FreelancerPayoutsPage() {
  return (
    <>
      <PageHeader title="Payment history" description="Payouts for completed assignments, with transaction references once paid." />
      <DataTable<Row> endpoint="/payouts" emptyTitle="No payouts yet" columns={[
        { key: 'createdAt', header: 'Created', render: (r) => formatDate(r.createdAt) },
        { key: 'items', header: 'For', render: (r) => <span className="line-clamp-1">{r.items.map((i) => i.assignment.title).join(', ')}</span> },
        { key: 'amount', header: 'Amount', render: (r) => formatMoney(r.amount, r.currencyCode) },
        { key: 'method', header: 'Method', hideOnMobile: true, render: (r) => humanize(r.method) },
        { key: 'transactionReference', header: 'Reference', hideOnMobile: true, render: (r) => <span className="font-mono text-xs">{r.transactionReference ?? '—'}</span> },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        { key: 'paidAt', header: 'Paid', render: (r) => formatDate(r.paidAt), hideOnMobile: true },
      ]} />
    </>
  );
}
