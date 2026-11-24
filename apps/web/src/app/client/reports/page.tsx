'use client';

import { REPORT_TYPES } from '@tsr/shared';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { PageHeader } from '@/components/dashboard/widgets';
import { formatDate, humanize } from '@/lib/utils';

type Row = { publicId: string; title: string; type: string; periodStart: string | null; periodEnd: string | null; publishedAt: string | null; project: { name: string }; [k: string]: unknown };

export default function ClientReportsPage() {
  return (
    <>
      <PageHeader title="Reports" description="SEO, keyword, website audit, ads and social media reports for your projects." />
      <DataTable<Row> endpoint="/reports" rowHref={(r) => `/client/reports/${r.publicId}`} emptyTitle="No reports published yet" filters={[{ key: 'type', label: 'Type', options: opts(REPORT_TYPES, humanize) }]} columns={[
        { key: 'title', header: 'Report', render: (r) => <span className="font-medium">{r.title}</span> },
        { key: 'type', header: 'Type', render: (r) => humanize(r.type) },
        { key: 'project', header: 'Project', hideOnMobile: true, render: (r) => r.project.name },
        { key: 'period', header: 'Period', hideOnMobile: true, render: (r) => `${formatDate(r.periodStart)} – ${formatDate(r.periodEnd)}` },
        { key: 'publishedAt', header: 'Published', render: (r) => formatDate(r.publishedAt) },
      ]} />
    </>
  );
}
