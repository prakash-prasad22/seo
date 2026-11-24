'use client';

import { ASSIGNMENT_STATUSES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { DataTable } from '@/components/dashboard/data-table';
import { FormDialog, opts } from '@/components/dashboard/form-dialog';
import { CURRENCY_OPTIONS, useFreelancerOptions, useProjectOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; title: string; status: string; agreedAmount: string; currencyCode: string; dueDate: string | null; freelancer: { user: { fullName: string } }; project: { name: string } | null; contract: { status: string } | null; _count: { submissions: number }; [k: string]: unknown };

export default function AssignmentsPage() {
  const router = useRouter();
  const can = useCan();
  const freelancers = useFreelancerOptions(can('assignment.manage'));
  const projects = useProjectOptions();
  return (
    <>
      <PageHeader title="Work assignments" description="Assign work directly to any approved freelancer, or select applicants from jobs." actions={can('assignment.manage') && (
        <FormDialog trigger={<><Plus />Direct assignment</>} title="Assign work" wide initial={{ currencyCode: 'INR' }} fields={[
          { name: 'freelancerId', label: 'Freelancer', type: 'select', options: freelancers, required: true }, { name: 'title', label: 'Title', required: true },
          { name: 'agreedAmount', label: 'Agreed amount', type: 'money', required: true }, { name: 'currencyCode', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS, required: true },
          { name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'projectId', label: 'Client project', type: 'select', options: projects },
          { name: 'description', label: 'Brief', type: 'textarea', full: true }, { name: 'contractTerms', label: 'Contract terms (optional)', type: 'textarea', full: true },
        ]} onSubmit={async (v) => { const a = await apiPost<{ publicId: string }>('/assignments', v); router.push(`/admin/assignments/${a.publicId}`); }} />
      )} />
      <DataTable<Row>
        endpoint="/assignments"
        rowHref={(r) => `/admin/assignments/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(ASSIGNMENT_STATUSES, humanize) }]}
        columns={[
          { key: 'title', header: 'Assignment', render: (r) => <span className="font-medium">{r.title}</span> },
          { key: 'freelancer', header: 'Freelancer', render: (r) => r.freelancer.user.fullName },
          { key: 'project', header: 'Project', hideOnMobile: true, render: (r) => r.project?.name ?? '—' },
          { key: 'amount', header: 'Amount', render: (r) => formatMoney(r.agreedAmount, r.currencyCode) },
          { key: 'contract', header: 'Contract', hideOnMobile: true, render: (r) => (r.contract ? <StatusBadge status={r.contract.status} /> : '—') },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'dueDate', header: 'Due', hideOnMobile: true, render: (r) => formatDate(r.dueDate) },
        ]}
      />
    </>
  );
}
