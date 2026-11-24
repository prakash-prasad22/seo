'use client';

import { INVOICE_STATUSES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { useCan } from '@/components/dashboard/session';
import { PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; invoiceNumber: string | null; status: string; currencyCode: string; issueDate: string | null; dueDate: string | null; total: string; balanceDue: string; client: { companyName: string }; [k: string]: unknown };

export default function InvoicesPage() {
  const can = useCan();
  return (
    <>
      <PageHeader title="Invoices" description="GST-ready invoices in any supported currency. Issued invoices are immutable." actions={can('invoice.manage') && <Button asChild size="sm"><Link href="/admin/invoices/new"><Plus />New invoice</Link></Button>} />
      <DataTable<Row>
        endpoint="/invoices"
        rowHref={(r) => `/admin/invoices/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(INVOICE_STATUSES, humanize) }]}
        columns={[
          { key: 'invoiceNumber', header: 'Invoice', render: (r) => <span className="font-medium">{r.invoiceNumber ?? 'Draft'}</span> },
          { key: 'client', header: 'Client', render: (r) => r.client.companyName },
          { key: 'total', header: 'Total', sortable: true, render: (r) => formatMoney(r.total, r.currencyCode) },
          { key: 'balanceDue', header: 'Balance', render: (r) => formatMoney(r.balanceDue, r.currencyCode), hideOnMobile: true },
          { key: 'issueDate', header: 'Issued', sortable: true, hideOnMobile: true, render: (r) => formatDate(r.issueDate) },
          { key: 'dueDate', header: 'Due', sortable: true, hideOnMobile: true, render: (r) => formatDate(r.dueDate) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </>
  );
}
