'use client';

import { CONTENT_STATUSES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/dashboard/data-table';
import { opts } from '@/components/dashboard/form-dialog';
import { useCan } from '@/components/dashboard/session';
import { ConfirmAction, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { cn, humanize, timeAgo } from '@/lib/utils';

type Row = { publicId: string; slug: string; h1: string; primaryKeyword: string; status: string; robotsIndex: boolean; qualityScore: number | null; updatedAt: string; country: { name: string }; city: { name: string } | null; [k: string]: unknown };

export default function LocationsAdminPage() {
  const can = useCan();
  const [selected, setSelected] = useState<string[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 20 ? (toast.error('Bulk operations are limited to 20 pages'), s) : [...s, id]));

  const bulk = (action: string, label: string) => (
    <ConfirmAction
      label={label}
      disabled={!selected.length}
      title={`${label} ${selected.length} page(s)?`}
      description={action === 'publish' ? 'Each page must pass the quality gate. Pages that fail will be skipped and reported.' : undefined}
      typeToConfirm="CONFIRM"
      onConfirm={async () => {
        const r = await apiPost<{ succeeded: number; failed: number; results: { id: string; ok: boolean; error?: string }[] }>('/admin/locations/bulk', { ids: selected, action, confirm: 'CONFIRM' });
        toast[r.failed ? 'warning' : 'success'](`${r.succeeded} succeeded, ${r.failed} failed`);
        r.results.filter((x) => !x.ok).slice(0, 5).forEach((x) => toast.error(x.error));
        setSelected([]);
        setReloadKey((k) => k + 1);
      }}
    />
  );

  return (
    <>
      <PageHeader
        title="Location pages"
        description="Every location page needs unique, accurate local content and passes a quality gate before it can be indexed. Pages are never auto-generated or auto-published."
        actions={can('location.write') && <Button asChild size="sm"><Link href="/admin/locations/new"><Plus />New location page</Link></Button>}
      />
      <DataTable<Row>
        endpoint="/admin/locations"
        reloadKey={reloadKey}
        defaultSort="updatedAt"
        filters={[{ key: 'status', label: 'Status', options: opts(CONTENT_STATUSES, humanize) }]}
        toolbar={
          <>
            <span className="self-center text-xs text-muted-foreground">{selected.length} selected</span>
            {can('location.write') && bulk('submit-review', 'Submit for review')}
            {can('location.publish') && bulk('publish', 'Publish')}
            {can('location.publish') && bulk('unpublish', 'Unpublish')}
            {can('location.publish') && bulk('archive', 'Archive')}
          </>
        }
        columns={[
          { key: 'select', header: '', className: 'w-8', render: (r) => <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={selected.includes(r.publicId)} onChange={() => toggle(r.publicId)} onClick={(e) => e.stopPropagation()} aria-label={`Select ${r.slug}`} /> },
          { key: 'h1', header: 'Page', render: (r) => <Link href={`/admin/locations/${r.publicId}`} className="block hover:text-primary-strong"><span className="block font-medium">{r.h1}</span><span className="text-xs text-muted-foreground">/{r.slug}</span></Link> },
          { key: 'city', header: 'Location', hideOnMobile: true, render: (r) => [r.city?.name, r.country.name].filter(Boolean).join(', ') },
          { key: 'qualityScore', header: 'Quality', sortable: true, render: (r) => <span className={cn('font-semibold tabular-nums', (r.qualityScore ?? 0) >= 80 ? 'text-success' : (r.qualityScore ?? 0) >= 50 ? 'text-warning' : 'text-danger')}>{r.qualityScore ?? '—'}</span> },
          { key: 'robotsIndex', header: 'Index', render: (r) => (r.robotsIndex ? <Badge tone="green">index</Badge> : <Badge>noindex</Badge>) },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'updatedAt', header: 'Updated', sortable: true, hideOnMobile: true, render: (r) => timeAgo(r.updatedAt) },
        ]}
      />
    </>
  );
}
