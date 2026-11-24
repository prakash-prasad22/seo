'use client';

import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney } from '@/lib/utils';

type Row = { publicId: string; invoiceNumber: string | null; status: string; currencyCode: string; issueDate: string | null; dueDate: string | null; total: string; balanceDue: string; [k: string]: unknown };

export default function ClientInvoicesPage() {
  return (
    <>
      <PageHeader title="Invoices" description="Download invoices and pay online in INR (Razorpay) or international currencies." />
      <DataTable<Row> endpoint="/invoices" rowHref={(r) => `/client/invoices/${r.publicId}`} emptyTitle="No invoices yet" filters={[{ key: 'status', label: 'Status', options: ['ISSUED', 'PARTIALLY_PAID', 'PAID', 'OVERDUE', 'REFUNDED', 'VOID'].map((s) => ({ value: s, label: s.replace('_', ' ') })) }]} columns={[
        { key: 'invoiceNumber', header: 'Invoice', render: (r) => <span className="font-medium">{r.invoiceNumber}</span> },
        { key: 'issueDate', header: 'Issued', render: (r) => formatDate(r.issueDate), hideOnMobile: true },
        { key: 'dueDate', header: 'Due', render: (r) => formatDate(r.dueDate) },
        { key: 'total', header: 'Total', render: (r) => formatMoney(r.total, r.currencyCode) },
        { key: 'balanceDue', header: 'Balance', render: (r) => formatMoney(r.balanceDue, r.currencyCode), hideOnMobile: true },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      ]} />
    </>
  );
}
