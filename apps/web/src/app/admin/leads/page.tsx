'use client';

import { LEAD_STATUSES, PRIORITIES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { DataTable } from '@/components/dashboard/data-table';
import { FormDialog, opts } from '@/components/dashboard/form-dialog';
import { useCan } from '@/components/dashboard/session';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { humanize, timeAgo } from '@/lib/utils';

type Lead = { publicId: string; fullName: string; email: string; phone: string | null; company: string | null; serviceInterest: string | null; status: string; priority: string; createdAt: string; source: { name: string } | null; assignedTo: { fullName: string } | null; [k: string]: unknown };

export default function LeadsPage() {
  const router = useRouter();
  const can = useCan();
  return (
    <>
      <PageHeader title="Leads" description="Every enquiry from the website, location pages and manual entry." actions={can('lead.manage') && (
        <FormDialog trigger={<><Plus />New lead</>} title="Add lead manually" wide fields={[
          { name: 'fullName', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'phone', label: 'Phone' }, { name: 'company', label: 'Company' },
          { name: 'serviceInterest', label: 'Service interest' }, { name: 'priority', label: 'Priority', type: 'select', options: opts(PRIORITIES, humanize) }, { name: 'message', label: 'Notes / message', type: 'textarea', full: true },
        ]} onSubmit={async (v) => { const l = await apiPost<{ publicId: string }>('/admin/leads', v); router.push(`/admin/leads/${l.publicId}`); }} />
      )} />
      <DataTable<Lead>
        endpoint="/admin/leads"
        defaultSort="createdAt"
        rowHref={(r) => `/admin/leads/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(LEAD_STATUSES, humanize) }]}
        columns={[
          { key: 'fullName', header: 'Name', sortable: true, render: (r) => <span><span className="block font-medium">{r.fullName}</span><span className="text-xs text-muted-foreground">{r.email}</span></span> },
          { key: 'company', header: 'Company', hideOnMobile: true, render: (r) => r.company ?? '—' },
          { key: 'serviceInterest', header: 'Interest', hideOnMobile: true, render: (r) => r.serviceInterest ?? '—' },
          { key: 'source', header: 'Source', hideOnMobile: true, render: (r) => r.source?.name ?? '—' },
          { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
          { key: 'priority', header: 'Priority', hideOnMobile: true, render: (r) => <StatusBadge status={r.priority} /> },
          { key: 'assignedTo', header: 'Owner', hideOnMobile: true, render: (r) => r.assignedTo?.fullName ?? 'Unassigned' },
          { key: 'createdAt', header: 'Received', sortable: true, render: (r) => timeAgo(r.createdAt) },
        ]}
      />
    </>
  );
}
