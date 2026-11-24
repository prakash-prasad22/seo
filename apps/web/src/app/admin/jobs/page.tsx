'use client';

import { JOB_STATUSES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { useCan } from '@/components/dashboard/session';
import { PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { jobBudget } from '@/lib/jobs';
import { formatDate, humanize } from '@/lib/utils';

type Row = { publicId: string; title: string; status: string; budgetMin: string | null; budgetMax: string | null; currencyCode: string; budgetType: string; applicationDeadline: string | null; createdAt: string; category: { name: string }; _count: { applications: number; assignments: number }; [k: string]: unknown };

export default function JobsPage() {
  const can = useCan();
  return (
    <>
      <PageHeader title="Jobs" description="Open jobs appear on /careers and in the freelancer portal." actions={
        <>
          <Button asChild variant="outline" size="sm"><Link href="/admin/content/job-categories">Categories</Link></Button>
          <Button asChild variant="outline" size="sm"><Link href="/admin/content/skills">Skills</Link></Button>
          {can('job.manage') && <Button asChild size="sm"><Link href="/admin/jobs/new"><Plus />New job</Link></Button>}
        </>
      } />
      <DataTable<Row>
        endpoint="/admin/jobs"
        rowHref={(r) => `/admin/jobs/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(JOB_STATUSES, humanize) }]}
        columns={[
          { key: 'title', header: 'Job', render: (r) => <span><span className="block font-medium">{r.title}</span><span className="text-xs text-muted-foreground">{r.category.name}</span></span> },
          { key: 'budget', header: 'Budget', hideOnMobile: true, render: (r) => jobBudget(r) },
          { key: 'applications', header: 'Applicants', render: (r) => r._count.applications },
          { key: 'deadline', header: 'Deadline', hideOnMobile: true, render: (r) => formatDate(r.applicationDeadline) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </>
  );
}
