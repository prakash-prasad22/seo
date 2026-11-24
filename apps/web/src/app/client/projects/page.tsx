'use client';

import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader, Progress } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatDate } from '@/lib/utils';

type Row = { publicId: string; code: string; name: string; status: string; progress: number; dueDate: string | null; manager: { fullName: string } | null; [k: string]: unknown };

export default function ClientProjectsPage() {
  return (
    <>
      <PageHeader title="Projects" />
      <DataTable<Row> endpoint="/projects" rowHref={(r) => `/client/projects/${r.publicId}`} emptyTitle="No projects yet" columns={[
        { key: 'name', header: 'Project', render: (r) => <span><span className="block font-medium">{r.name}</span><span className="text-xs text-muted-foreground">{r.code}</span></span> },
        { key: 'manager', header: 'Manager', hideOnMobile: true, render: (r) => r.manager?.fullName ?? '—' },
        { key: 'progress', header: 'Progress', className: 'w-44', render: (r) => <Progress value={r.progress} /> },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        { key: 'dueDate', header: 'Due', hideOnMobile: true, render: (r) => formatDate(r.dueDate) },
      ]} />
    </>
  );
}
