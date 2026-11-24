'use client';

import Link from 'next/link';
import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatDateTime, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; provider: string; amount: string; amountRefunded: string; currencyCode: string; status: string; method: string | null; capturedAt: string | null; invoice: { publicId: string; invoiceNumber: string | null }; [k: string]: unknown };

export default function ClientPaymentsPage() {
  return (
    <>
      <PageHeader title="Payment history" />
      <DataTable<Row> endpoint="/payments" emptyTitle="No payments yet" columns={[
        { key: 'capturedAt', header: 'Date', render: (r) => formatDateTime(r.capturedAt) },
        { key: 'invoice', header: 'Invoice', render: (r) => <Link href={`/client/invoices/${r.invoice.publicId}`} className="font-medium text-primary-strong hover:underline">{r.invoice.invoiceNumber}</Link> },
        { key: 'amount', header: 'Amount', render: (r) => formatMoney(r.amount, r.currencyCode) },
        { key: 'method', header: 'Method', hideOnMobile: true, render: (r) => `${humanize(r.provider)}${r.method ? ` · ${humanize(r.method)}` : ''}` },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ]} />
    </>
  );
}
