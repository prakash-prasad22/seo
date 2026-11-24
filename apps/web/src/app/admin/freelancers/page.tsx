'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { DataTable } from '@/components/dashboard/data-table';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

type Row = { publicId: string; headline: string | null; country: string; city: string | null; experienceYears: number; availability: string; expectedRate: string | null; rateUnit: string; currencyCode: string; approvalStatus: string; createdAt: string; user: { fullName: string; email: string; emailVerifiedAt: string | null }; skills: { skill: { name: string } }[]; _count: { applications: number; assignments: number }; [k: string]: unknown };

function Inner() {
  const status = useSearchParams().get('status') ?? undefined;
  return (
    <>
      <PageHeader title="Freelancers" description="Review registrations, approve qualified freelancers and manage the network." />
      <DataTable<Row>
        endpoint="/admin/freelancers"
        extraQuery={status ? { approvalStatus: status } : undefined}
        rowHref={(r) => `/admin/freelancers/${r.publicId}`}
        filters={[{ key: 'approvalStatus', label: 'Approval', options: ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((s) => ({ value: s, label: humanize(s) })) }]}
        columns={[
          { key: 'name', header: 'Freelancer', render: (r) => <span><span className="block font-medium">{r.user.fullName}</span><span className="text-xs text-muted-foreground">{r.headline ?? r.user.email}</span></span> },
          { key: 'skills', header: 'Skills', hideOnMobile: true, render: (r) => <span className="line-clamp-1 text-xs">{r.skills.map((s) => s.skill.name).join(', ')}</span> },
          { key: 'location', header: 'Location', hideOnMobile: true, render: (r) => [r.city, r.country].filter(Boolean).join(', ') },
          { key: 'exp', header: 'Exp.', render: (r) => `${r.experienceYears}y` },
          { key: 'rate', header: 'Rate', hideOnMobile: true, render: (r) => (r.expectedRate ? `${formatMoney(r.expectedRate, r.currencyCode)}/${humanize(r.rateUnit).toLowerCase()}` : '—') },
          { key: 'approvalStatus', header: 'Status', render: (r) => <span className="flex flex-col gap-1"><StatusBadge status={r.approvalStatus} />{!r.user.emailVerifiedAt && <span className="text-[10px] text-warning">email unverified</span>}</span> },
          { key: 'createdAt', header: 'Joined', hideOnMobile: true, render: (r) => formatDate(r.createdAt) },
        ]}
      />
    </>
  );
}

export default function FreelancersPage() {
  return <Suspense><Inner /></Suspense>;
}
