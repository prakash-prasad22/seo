'use client';

import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Info, Minus } from 'lucide-react';
import { FileList, type FileItem } from './files';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { cn, formatDate, humanize } from '@/lib/utils';

export interface ReportData {
  publicId: string; title: string; type: string; status: string; summary: string | null; periodStart: string | null; periodEnd: string | null; publishedAt: string | null;
  project: { publicId: string; name: string }; client: { publicId: string; companyName: string };
  data: { metrics?: { label: string; value: string; change?: string; note?: string }[]; keywords?: { keyword: string; position?: number | null; previous?: number | null; volume?: number | null; url?: string }[]; issues?: { severity: 'critical' | 'warning' | 'notice'; title: string; detail?: string; status?: 'open' | 'fixed' }[] } | null;
  files: FileItem[];
}

export function ReportView({ r }: { r: ReportData }) {
  const d = r.data ?? {};
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <StatusBadge status={r.status} /> {humanize(r.type)} report · {r.project.name} · {formatDate(r.periodStart)} – {formatDate(r.periodEnd)}
      </div>
      {!!d.metrics?.length && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {d.metrics.map((m) => {
            const up = m.change?.trim().startsWith('+');
            const down = m.change?.trim().startsWith('-');
            return (
              <Card key={m.label} className="p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{m.label}</p>
                <p className="mt-2 font-display text-2xl font-extrabold">{m.value}</p>
                {m.change && <p className={cn('mt-1 flex items-center gap-1 text-xs font-semibold', up ? 'text-success' : down ? 'text-danger' : 'text-muted-foreground')}>{up ? <ArrowUp className="size-3" /> : down ? <ArrowDown className="size-3" /> : <Minus className="size-3" />}{m.change}</p>}
                {m.note && <p className="mt-1 text-xs text-muted-foreground">{m.note}</p>}
              </Card>
            );
          })}
        </div>
      )}
      {r.summary && <Card><CardHeader><CardTitle>Summary</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm leading-relaxed">{r.summary}</p></CardContent></Card>}
      {!!d.keywords?.length && (
        <Card>
          <CardHeader><CardTitle>Keyword rankings</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground"><tr><th className="py-2">Keyword</th><th>Position</th><th>Change</th><th>Volume</th><th className="hidden md:table-cell">URL</th></tr></thead>
              <tbody>
                {d.keywords.map((k) => {
                  const delta = k.previous != null && k.position != null ? k.previous - k.position : null;
                  return (
                    <tr key={k.keyword} className="border-t border-border">
                      <td className="py-2 font-medium">{k.keyword}</td>
                      <td>{k.position ?? '—'}</td>
                      <td className={cn(delta && delta > 0 && 'text-success', delta && delta < 0 && 'text-danger')}>{delta == null ? '—' : delta === 0 ? '0' : delta > 0 ? `▲ ${delta}` : `▼ ${-delta}`}</td>
                      <td>{k.volume?.toLocaleString() ?? '—'}</td>
                      <td className="hidden max-w-xs truncate text-muted-foreground md:table-cell">{k.url ?? ''}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
      {!!d.issues?.length && (
        <Card>
          <CardHeader><CardTitle>Audit findings</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {d.issues.map((i, idx) => (
                <li key={idx} className="flex gap-3 rounded-lg border border-border p-3 text-sm">
                  {i.status === 'fixed' ? <CheckCircle2 className="size-5 shrink-0 text-success" /> : i.severity === 'critical' ? <AlertCircle className="size-5 shrink-0 text-danger" /> : <Info className={cn('size-5 shrink-0', i.severity === 'warning' ? 'text-warning' : 'text-primary')} />}
                  <div><p className="font-medium">{i.title} <span className="text-xs font-normal uppercase text-muted-foreground">· {i.severity}{i.status ? ` · ${i.status}` : ''}</span></p>{i.detail && <p className="mt-1 text-muted-foreground">{i.detail}</p>}</div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {r.files.length > 0 && <Card><CardHeader><CardTitle>Attachments</CardTitle></CardHeader><CardContent><FileList files={r.files} /></CardContent></Card>}
    </div>
  );
}
