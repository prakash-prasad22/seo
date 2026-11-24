'use client';

import { REPORT_TYPES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { useCan } from '@/components/dashboard/session';
import { PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { formatDate, humanize } from '@/lib/utils';

type Row = { publicId: string; title: string; type: string; status: string; periodStart: string | null; periodEnd: string | null; project: { name: string }; client: { companyName: string }; createdAt: string; [k: string]: unknown };

export default function ReportsPage() {
  const can = useCan();
  return (
    <>
      <PageHeader title="Reports" description="SEO, keyword, audit, ads and social reports. Clients only see published reports." actions={can('report.manage') && <Button asChild size="sm"><Link href="/admin/reports/new"><Plus />New report</Link></Button>} />
      <DataTable<Row>
        endpoint="/reports"
        rowHref={(r) => `/admin/reports/${r.publicId}`}
        filters={[{ key: 'type', label: 'Type', options: opts(REPORT_TYPES, humanize) }]}
        columns={[
          { key: 'title', header: 'Report', render: (r) => <span className="font-medium">{r.title}</span> },
          { key: 'type', header: 'Type', render: (r) => humanize(r.type) },
          { key: 'client', header: 'Client', render: (r) => r.client.companyName, hideOnMobile: true },
          { key: 'project', header: 'Project', render: (r) => r.project.name, hideOnMobile: true },
          { key: 'period', header: 'Period', render: (r) => `${formatDate(r.periodStart)} – ${formatDate(r.periodEnd)}`, hideOnMobile: true },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </>
  );
}
