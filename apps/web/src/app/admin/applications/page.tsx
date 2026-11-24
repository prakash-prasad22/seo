'use client';

import { APPLICATION_STATUSES } from '@tsr/shared';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatMoney, humanize, timeAgo } from '@/lib/utils';

type Row = { publicId: string; status: string; proposedRate: string | null; currencyCode: string; estimatedDays: number | null; createdAt: string; job: { title: string }; freelancer: { user: { fullName: string; email: string }; experienceYears: number; skills: { skill: { name: string } }[] }; [k: string]: unknown };

export default function ApplicationsPage() {
  return (
    <>
      <PageHeader title="Job applications" description="Multiple freelancers can apply to each job. Shortlist, reject or select the best fit." />
      <DataTable<Row>
        endpoint="/admin/applications"
        rowHref={(r) => `/admin/applications/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(APPLICATION_STATUSES, humanize) }]}
        columns={[
          { key: 'freelancer', header: 'Freelancer', render: (r) => <span><span className="block font-medium">{r.freelancer.user.fullName}</span><span className="text-xs text-muted-foreground">{r.freelancer.experienceYears}y · {r.freelancer.skills.slice(0, 3).map((s) => s.skill.name).join(', ')}</span></span> },
          { key: 'job', header: 'Job', render: (r) => r.job.title },
          { key: 'rate', header: 'Proposal', hideOnMobile: true, render: (r) => (r.proposedRate ? `${formatMoney(r.proposedRate, r.currencyCode)}${r.estimatedDays ? ` · ${r.estimatedDays}d` : ''}` : '—') },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'createdAt', header: 'Applied', hideOnMobile: true, render: (r) => timeAgo(r.createdAt) },
        ]}
      />
    </>
  );
}
