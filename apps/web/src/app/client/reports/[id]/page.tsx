'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ReportView, type ReportData } from '@/components/dashboard/report-view';
import { useApi } from '@/components/dashboard/use-api';
import { ErrorBlock, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';

export default function ClientReportPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useApi<ReportData>(`/reports/${id}`);
  if (error) return <ErrorBlock message={error.message} />;
  if (!data) return <LoadingBlock />;
  return (
    <>
      <PageHeader title={data.title} actions={<Button asChild variant="ghost"><Link href="/client/reports">All reports</Link></Button>} />
      <ReportView r={data} />
    </>
  );
}
