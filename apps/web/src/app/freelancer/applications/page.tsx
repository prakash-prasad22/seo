'use client';

import Link from 'next/link';
import { useState } from 'react';
import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { formatDate, formatMoney } from '@/lib/utils';

type Row = { publicId: string; status: string; proposedRate: string | null; currencyCode: string; createdAt: string; job: { title: string; status: string }; assignment: { publicId: string } | null; [k: string]: unknown };

export default function FreelancerApplicationsPage() {
  const [k, setK] = useState(0);
  return (
    <>
      <PageHeader title="My applications" description="Full history of every job you've applied to." />
      <DataTable<Row> endpoint="/portal/freelancer/applications" reloadKey={k} emptyTitle="You haven't applied to any jobs yet" columns={[
        { key: 'job', header: 'Job', render: (r) => <span className="font-medium">{r.job.title}</span> },
        { key: 'proposedRate', header: 'Your rate', render: (r) => (r.proposedRate ? formatMoney(r.proposedRate, r.currencyCode) : '—'), hideOnMobile: true },
        { key: 'createdAt', header: 'Applied', render: (r) => formatDate(r.createdAt), hideOnMobile: true },
        { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        { key: 'actions', header: '', render: (r) => r.assignment ? <Button asChild size="sm" variant="outline"><Link href={`/freelancer/assignments/${r.assignment.publicId}`}>Open assignment</Link></Button> : ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED'].includes(r.status) ? <Button size="sm" variant="ghost" onClick={() => confirm('Withdraw this application?') && withToast(async () => { await apiPost(`/portal/freelancer/applications/${r.publicId}/withdraw`); setK((x) => x + 1); }, 'Application withdrawn')}>Withdraw</Button> : null },
      ]} />
    </>
  );
}
