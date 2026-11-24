'use client';

import Link from 'next/link';
import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { Badge, StatusBadge } from '@/components/ui/card';
import { formatDateTime, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; provider: string; providerPaymentId: string; amount: string; amountRefunded: string; currencyCode: string; status: string; method: string | null; verificationSource: string; capturedAt: string | null; invoice: { publicId: string; invoiceNumber: string | null; client: { companyName: string } }; [k: string]: unknown };

export default function PaymentsPage() {
  return (
    <>
      <PageHeader title="Payments" description="Only verified payments (gateway signature, signed webhook or confirmed manual entry) appear here." />
      <DataTable<Row>
        endpoint="/payments"
        filters={[{ key: 'provider', label: 'Gateway', options: ['RAZORPAY', 'STRIPE', 'MANUAL'].map((p) => ({ value: p, label: humanize(p) })) }]}
        columns={[
          { key: 'invoice', header: 'Invoice', render: (r) => <Link href={`/admin/invoices/${r.invoice.publicId}`} className="font-medium hover:text-primary-strong">{r.invoice.invoiceNumber}</Link> },
          { key: 'client', header: 'Client', render: (r) => r.invoice.client.companyName, hideOnMobile: true },
          { key: 'amount', header: 'Amount', render: (r) => <span>{formatMoney(r.amount, r.currencyCode)}{Number(r.amountRefunded) > 0 && <span className="block text-xs text-danger">−{formatMoney(r.amountRefunded, r.currencyCode)}</span>}</span> },
          { key: 'provider', header: 'Via', render: (r) => <span>{humanize(r.provider)}<span className="block text-xs text-muted-foreground">{r.method ? humanize(r.method) : ''}</span></span> },
          { key: 'verificationSource', header: 'Verified by', hideOnMobile: true, render: (r) => <Badge tone="indigo">{humanize(r.verificationSource)}</Badge> },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'capturedAt', header: 'Date', hideOnMobile: true, render: (r) => formatDateTime(r.capturedAt) },
        ]}
      />
    </>
  );
}
