'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { notFound, useParams } from 'next/navigation';
import { DataTable } from '@/components/dashboard/data-table';
import { useCan } from '@/components/dashboard/session';
import { PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { RESOURCES } from '../config';

const RELATED: Record<string, [string, string][]> = {
  services: [['service-categories', 'Categories'], ['pricing-plans', 'Pricing plans']],
  'blog-posts': [['blog-categories', 'Categories'], ['blog-tags', 'Tags']],
  cities: [['countries', 'Countries'], ['states', 'States']],
  faqs: [['industries', 'Industries']],
};

export default function ResourceListPage() {
  const { resource } = useParams<{ resource: string }>();
  const can = useCan();
  const cfg = RESOURCES[resource];
  if (!cfg) notFound();
  return (
    <>
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        actions={
          <>
            {(RELATED[resource] ?? []).map(([r, l]) => <Button key={r} asChild variant="outline" size="sm"><Link href={`/admin/content/${r}`}>{l}</Link></Button>)}
            {can(...cfg.write) && <Button asChild size="sm"><Link href={`/admin/content/${resource}/new`}><Plus />New {cfg.singular}</Link></Button>}
          </>
        }
      />
      <DataTable endpoint={cfg.endpoint} columns={cfg.columns} filters={cfg.filters} defaultSort={cfg.defaultSort} rowHref={(r) => `/admin/content/${resource}/${r.id}`} emptyTitle={`No ${cfg.title.toLowerCase()} yet`} />
    </>
  );
}
