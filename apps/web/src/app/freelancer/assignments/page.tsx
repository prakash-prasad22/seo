'use client';

import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney } from '@/lib/utils';

type Row = { publicId: string; title: string; status: string; agreedAmount: string; currencyCode: string; dueDate: string | null; project: { name: string } | null; contract: { status: string } | null; [k: string]: unknown };

export default function FreelancerAssignmentsPage() {
  return (
    <>
      <PageHeader title="Assignments" description="Work assigned to you, including completed tasks." />
      <DataTable<Row> endpoint="/assignments" rowHref={(r) => `/freelancer/assignments/${r.publicId}`} emptyTitle="No assignments yet" columns={[
        { key: 'title', header: 'Assignment', render: (r) => <span className="font-medium">{r.title}</span> },
        { key: 'project', header: 'Project', hideOnMobile: true, render: (r) => r.project?.name ?? '—' },
        { key: 'amount', header: 'Amount', render: (r) => formatMoney(r.agreedAmount, r.currencyCode) },
        { key: 'contract', header: 'Contract', hideOnMobile: true, render: (r) => (r.contract ? <StatusBadge status={r.contract.status} /> : '—') },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        { key: 'dueDate', header: 'Due', render: (r) => formatDate(r.dueDate), hideOnMobile: true },
      ]} />
    </>
  );
}
