'use client';

import { REPORT_TYPES } from '@tsr/shared';
import { Eye, Plus, Send, Trash2 } from 'lucide-react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileList, FileUploader, type FileItem } from '@/components/dashboard/files';
import { useProjectOptions } from '@/components/dashboard/lookups';
import { ReportView, type ReportData } from '@/components/dashboard/report-view';
import { useApi } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/overlays';
import { apiDelete, apiPatch, apiPost, errorMessage } from '@/lib/api-client';
import { humanize } from '@/lib/utils';

type Metric = { label: string; value: string; change?: string };

/** Keyword CSV: keyword,position,previous,volume,url */
const parseKeywords = (csv: string) =>
  csv.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [keyword, position, previous, volume, url] = l.split(',').map((s) => s.trim());
    const n = (v?: string) => (v ? Number(v) : null);
    return { keyword, position: n(position), previous: n(previous), volume: n(volume), url: url || undefined };
  }).filter((k) => k.keyword && k.keyword.toLowerCase() !== 'keyword');

function Editor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const isNew = id === 'new';
  const { data, error } = useApi<ReportData>(isNew ? null : `/reports/${id}`);
  const projects = useProjectOptions();
  const [f, setF] = useState({ projectId: params.get('project') ?? '', type: 'SEO', title: '', summary: '', periodStart: '', periodEnd: '' });
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [keywordsCsv, setKeywordsCsv] = useState('');
  const [issues, setIssues] = useState('');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setF({ projectId: data.project.publicId, type: data.type, title: data.title, summary: data.summary ?? '', periodStart: data.periodStart?.slice(0, 10) ?? '', periodEnd: data.periodEnd?.slice(0, 10) ?? '' });
    setMetrics(data.data?.metrics ?? []);
    setKeywordsCsv((data.data?.keywords ?? []).map((k) => [k.keyword, k.position ?? '', k.previous ?? '', k.volume ?? '', k.url ?? ''].join(',')).join('\n'));
    setIssues((data.data?.issues ?? []).map((i) => `${i.severity}|${i.title}|${i.detail ?? ''}|${i.status ?? 'open'}`).join('\n'));
    setFiles(data.files);
  }, [data]);

  if (error) return <ErrorBlock message={error.message} />;
  if (!isNew && !data) return <LoadingBlock />;

  const payload = () => ({
    ...f,
    periodStart: f.periodStart ? new Date(f.periodStart).toISOString() : null,
    periodEnd: f.periodEnd ? new Date(f.periodEnd).toISOString() : null,
    data: {
      metrics: metrics.filter((m) => m.label && m.value),
      keywords: parseKeywords(keywordsCsv),
      issues: issues.split('\n').map((l) => l.split('|')).filter((p) => p[1]).map(([severity, title, detail, status]) => ({ severity: (['critical', 'warning', 'notice'].includes(severity) ? severity : 'notice') as 'notice', title, detail: detail || undefined, status: status === 'fixed' ? ('fixed' as const) : ('open' as const) })),
    },
    fileIds: files.map((x) => x.id),
  });

  const save = async () => {
    if (!f.projectId || f.title.length < 3) return toast.error('Choose a project and enter a title');
    setBusy(true);
    try {
      if (isNew) {
        const r = await apiPost<ReportData>('/reports', payload());
        toast.success('Report created');
        router.replace(`/admin/reports/${r.publicId}`);
      } else {
        const { projectId: _p, ...rest } = payload();
        await apiPatch(`/reports/${id}`, rest);
        toast.success('Report saved');
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const previewData: ReportData = { ...(data ?? ({} as ReportData)), ...f, status: data?.status ?? 'DRAFT', project: { publicId: f.projectId, name: projects.find((p) => p.value === f.projectId)?.label ?? '' }, client: data?.client ?? { publicId: '', companyName: '' }, publishedAt: data?.publishedAt ?? null, publicId: id, data: payload().data, files } as ReportData;

  return (
    <>
      <PageHeader title={isNew ? 'New report' : f.title} actions={
        <>
          <Dialog><DialogTrigger asChild><Button variant="outline" size="sm"><Eye />Preview</Button></DialogTrigger><DialogContent title="Client preview" wide><ReportView r={previewData} /></DialogContent></Dialog>
          {!isNew && data?.status === 'DRAFT' && <ConfirmAction variant="primary" icon={<Send />} label="Publish to client" title="Publish this report?" description="The client's contacts will be notified and can view it in their dashboard." onConfirm={async () => { await save(); await apiPost(`/reports/${id}/publish`); toast.success('Published'); router.refresh(); location.reload(); }} />}
          {!isNew && data?.status === 'PUBLISHED' && <ConfirmAction label="Unpublish" title="Hide this report from the client?" onConfirm={async () => { await apiPost(`/reports/${id}/unpublish`); location.reload(); }} />}
          {!isNew && <ConfirmAction variant="danger" label="Delete" title="Delete report?" onConfirm={async () => { await apiDelete(`/reports/${id}`); router.replace('/admin/reports'); }} />}
          <Button onClick={save} loading={busy}>Save</Button>
        </>
      } />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Project" htmlFor="r-proj" required className="sm:col-span-2"><Select id="r-proj" value={f.projectId} disabled={!isNew} onChange={(e) => setF({ ...f, projectId: e.target.value })}><option value="">Select…</option>{projects.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select></Field>
            <Field label="Type" htmlFor="r-type"><Select id="r-type" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{REPORT_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}</Select></Field>
            <Field label="Title" htmlFor="r-title" required><Input id="r-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Period start" htmlFor="r-ps"><Input id="r-ps" type="date" value={f.periodStart} onChange={(e) => setF({ ...f, periodStart: e.target.value })} /></Field>
            <Field label="Period end" htmlFor="r-pe"><Input id="r-pe" type="date" value={f.periodEnd} onChange={(e) => setF({ ...f, periodEnd: e.target.value })} /></Field>
            <Field label="Summary" htmlFor="r-sum" className="sm:col-span-2"><Textarea id="r-sum" rows={6} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} /></Field>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Key metrics</CardTitle><Button variant="outline" size="sm" onClick={() => setMetrics([...metrics, { label: '', value: '' }])}><Plus />Add</Button></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-xs text-muted-foreground">Enter values from your analytics sources (GSC, GA4, ad platforms). Use "+12%" / "-3%" for change.</p>
            {metrics.map((m, i) => (
              <div key={i} className="grid grid-cols-[1fr_7rem_6rem_auto] gap-2">
                <Input aria-label="Metric" placeholder="Organic clicks" value={m.label} onChange={(e) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <Input aria-label="Value" placeholder="12,450" value={m.value} onChange={(e) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
                <Input aria-label="Change" placeholder="+8%" value={m.change ?? ''} onChange={(e) => setMetrics(metrics.map((x, j) => (j === i ? { ...x, change: e.target.value } : x)))} />
                <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setMetrics(metrics.filter((_, j) => j !== i))}><Trash2 className="text-danger" /></Button>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Keyword rankings</CardTitle></CardHeader>
          <CardContent><Field label="CSV: keyword, position, previous, volume, url" htmlFor="r-kw"><Textarea id="r-kw" rows={8} className="font-mono text-xs" value={keywordsCsv} onChange={(e) => setKeywordsCsv(e.target.value)} placeholder="seo agency patna,4,9,1300,https://example.com/" /></Field></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Audit findings</CardTitle></CardHeader>
          <CardContent><Field label="One per line: severity|title|detail|status" htmlFor="r-is" hint="severity: critical, warning, notice · status: open, fixed"><Textarea id="r-is" rows={8} className="font-mono text-xs" value={issues} onChange={(e) => setIssues(e.target.value)} placeholder="critical|Pages blocked by robots.txt|/services/* disallowed|open" /></Field></CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Attachments</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <FileUploader category="REPORT" projectId={f.projectId || undefined} onUploaded={(x) => setFiles((fs) => [...fs, x])} label="Upload PDF/XLSX exports (e.g. GSC, Ahrefs, ad platform reports)" />
            <FileList files={files} onRemoved={(fid) => setFiles((fs) => fs.filter((x) => x.id !== fid))} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

export default function ReportEditorPage() {
  return <Suspense><Editor /></Suspense>;
}
