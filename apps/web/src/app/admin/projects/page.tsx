'use client';

import { PRIORITIES, PROJECT_STATUSES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { DataTable } from '@/components/dashboard/data-table';
import { FormDialog, opts } from '@/components/dashboard/form-dialog';
import { useClientOptions, useStaffOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { PageHeader, Progress } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { formatDate, humanize } from '@/lib/utils';

type Row = { publicId: string; code: string; name: string; status: string; priority: string; progress: number; dueDate: string | null; client: { companyName: string }; manager: { fullName: string } | null; [k: string]: unknown };

function ProjectsInner() {
  const router = useRouter();
  const can = useCan();
  const params = useSearchParams();
  const clients = useClientOptions();
  const staff = useStaffOptions();
  return (
    <>
      <PageHeader title="Projects" actions={can('project.manage') && (
        <FormDialog trigger={<><Plus />New project</>} title="New project" wide initial={{ clientId: params.get('newFor') ?? undefined, priority: 'MEDIUM' }} fields={[
          { name: 'clientId', label: 'Client', type: 'select', options: clients, required: true }, { name: 'name', label: 'Project name', required: true },
          { name: 'managerId', label: 'Project manager', type: 'select', options: staff }, { name: 'priority', label: 'Priority', type: 'select', options: opts(PRIORITIES, humanize) },
          { name: 'startDate', label: 'Start date', type: 'date' }, { name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'budget', label: 'Budget', type: 'money' }, { name: 'description', label: 'Description', type: 'textarea', full: true },
        ]} onSubmit={async (v) => { const p = await apiPost<{ publicId: string }>('/projects', v); router.push(`/admin/projects/${p.publicId}`); }} />
      )} />
      <DataTable<Row>
        endpoint="/projects"
        defaultSort="updatedAt"
        rowHref={(r) => `/admin/projects/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(PROJECT_STATUSES, humanize) }]}
        columns={[
          { key: 'name', header: 'Project', sortable: true, render: (r) => <span><span className="block font-medium">{r.name}</span><span className="text-xs text-muted-foreground">{r.code}</span></span> },
          { key: 'client', header: 'Client', render: (r) => r.client.companyName },
          { key: 'manager', header: 'Manager', hideOnMobile: true, render: (r) => r.manager?.fullName ?? '—' },
          { key: 'progress', header: 'Progress', sortable: true, className: 'w-40', render: (r) => <Progress value={r.progress} /> },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'dueDate', header: 'Due', sortable: true, hideOnMobile: true, render: (r) => formatDate(r.dueDate) },
        ]}
      />
    </>
  );
}

export default function ProjectsPage() {
  return <Suspense><ProjectsInner /></Suspense>;
}
