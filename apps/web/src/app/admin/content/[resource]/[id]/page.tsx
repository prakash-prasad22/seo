'use client';

import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { useApi } from '@/components/dashboard/use-api';
import { ErrorBlock, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/ui/card';
import { formatDateTime } from '@/lib/utils';
import { RESOURCES } from '../../config';
import { ResourceForm } from '../../resource-form';
import { PageSectionsEditor } from '../../sections-editor';

export default function ResourceEditPage() {
  const { resource, id } = useParams<{ resource: string; id: string }>();
  const cfg = RESOURCES[resource];
  if (!cfg) notFound();
  const isNew = id === 'new';
  const { data, error, loading, setData } = useApi<Record<string, unknown>>(isNew ? null : `${cfg.endpoint}/${id}`);
  if (error) return <ErrorBlock message={error.message} />;
  if (!isNew && (loading || !data)) return <LoadingBlock />;
  const title = isNew ? `New ${cfg.singular}` : String(data?.title ?? data?.name ?? data?.question ?? data?.authorName ?? data?.sourcePath ?? `Edit ${cfg.singular}`);
  return (
    <>
      <PageHeader
        title={title}
        description={!isNew && data ? <span className="flex items-center gap-2">{data.status ? <StatusBadge status={String(data.status)} /> : null}{data.updatedAt ? `Updated ${formatDateTime(String(data.updatedAt))}` : null}</span> : cfg.description}
        actions={<Button asChild variant="ghost"><Link href={`/admin/content/${resource}`}>Back to {cfg.title.toLowerCase()}</Link></Button>}
      />
      <ResourceForm cfg={cfg} resource={resource} row={isNew ? null : data} onSaved={setData} />
      {!isNew && cfg.childEditor === 'page-sections' && data && <PageSectionsEditor pageId={Number(data.id)} sections={(data.sections as never[]) ?? []} />}
    </>
  );
}
