'use client';

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { cn } from '@/lib/utils';
import { useApi, type Paged } from './use-api';

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
  className?: string;
  hideOnMobile?: boolean;
}
export interface FilterDef {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

/**
 * Server-paginated table: search (debounced), sorting, filters, pagination,
 * loading skeletons and row navigation. Works on mobile (horizontal scroll inside card only).
 */
export function DataTable<T extends Record<string, unknown>>({ endpoint, columns, filters, rowHref, extraQuery, emptyTitle, toolbar, reloadKey, defaultSort, onLoaded }: {
  endpoint: string;
  columns: Column<T>[];
  filters?: FilterDef[];
  rowHref?: (row: T) => string;
  extraQuery?: Record<string, unknown>;
  emptyTitle?: string;
  toolbar?: React.ReactNode;
  reloadKey?: number;
  defaultSort?: string;
  onLoaded?: (rows: T[]) => void;
}) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState<{ key?: string; order: 'asc' | 'desc' }>({ key: defaultSort, order: 'desc' });
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, loading, error, reload } = useApi<Paged<T>>(endpoint, { page, pageSize, search: debounced, sort: sort.key, order: sort.order, ...filterValues, ...extraQuery });
  useEffect(() => {
    if (reloadKey) void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);
  useEffect(() => {
    if (data && onLoaded) onLoaded(data.data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const toggleSort = (key: string) => setSort((s) => ({ key, order: s.key === key && s.order === 'desc' ? 'asc' : 'desc' }));
  const rows = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="rounded-xl border border-border bg-card">
      <div className="flex flex-col gap-3 border-b border-border p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative sm:max-w-xs sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="pl-9" aria-label="Search" />
          </div>
          {filters?.map((f) => (
            <Select key={f.key} aria-label={f.label} value={filterValues[f.key] ?? ''} onChange={(e) => { setFilterValues((v) => ({ ...v, [f.key]: e.target.value })); setPage(1); }} className="sm:w-44">
              <option value="">{f.label}: all</option>
              {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          ))}
        </div>
        {toolbar && <div className="flex flex-wrap gap-2">{toolbar}</div>}
      </div>

      {error ? (
        <div className="p-6 text-sm text-danger" role="alert">{error.message}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                {columns.map((c) => (
                  <th key={c.key} scope="col" className={cn('whitespace-nowrap px-4 py-3 font-semibold', c.hideOnMobile && 'hidden md:table-cell', c.className)} aria-sort={sort.key === c.key ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}>
                    {c.sortable ? (
                      <button type="button" onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-foreground">
                        {c.header}
                        {sort.key === c.key && (sort.order === 'asc' ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && !rows.length
                ? Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className="border-b border-border last:border-0">
                      {columns.map((c) => <td key={c.key} className={cn('px-4 py-3.5', c.hideOnMobile && 'hidden md:table-cell')}><Skeleton className="h-4 w-full max-w-40" /></td>)}
                    </tr>
                  ))
                : rows.map((row, ri) => (
                    <tr
                      key={(row.publicId as string) ?? (row.id as string) ?? ri}
                      onClick={rowHref ? () => router.push(rowHref(row)) : undefined}
                      onKeyDown={rowHref ? (e) => e.key === 'Enter' && router.push(rowHref(row)) : undefined}
                      tabIndex={rowHref ? 0 : undefined}
                      className={cn('border-b border-border transition-colors last:border-0', rowHref && 'cursor-pointer hover:bg-primary/5 focus-visible:bg-primary/5', loading && 'opacity-60')}
                    >
                      {columns.map((c) => (
                        <td key={c.key} className={cn('px-4 py-3', c.hideOnMobile && 'hidden md:table-cell', c.className)}>
                          {c.render ? c.render(row) : String(row[c.key] ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
          {!loading && !rows.length && <div className="p-6"><EmptyState title={emptyTitle ?? 'Nothing here yet'} description={debounced ? 'No results match your search.' : undefined} /></div>}
        </div>
      )}

      {meta && meta.total > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm text-muted-foreground sm:flex-row">
          <span>
            {(meta.page - 1) * meta.pageSize + 1}–{Math.min(meta.page * meta.pageSize, meta.total)} of {meta.total}
          </span>
          <div className="flex items-center gap-2">
            <Select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="h-8 w-20" aria-label="Rows per page">
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft /></Button>
            <span className="tabular-nums">{meta.page} / {meta.totalPages}</span>
            <Button variant="outline" size="icon" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
