'use client';

import { JOB_STATUSES, SKILL_LEVELS, SUPPORTED_CURRENCIES } from '@tsr/shared';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/dashboard/data-table';
import { useCan } from '@/components/dashboard/session';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ApiError, apiDelete, apiPatch, apiPost } from '@/lib/api-client';
import { cn, humanize, timeAgo } from '@/lib/utils';

interface Job { publicId: string; title: string; description: string; requirements: string | null; categoryId: number; budgetType: string; budgetMin: string | null; budgetMax: string | null; currencyCode: string; experienceLevel: string; locationType: string; status: string; applicationDeadline: string | null; maxAssignees: number; skills: { skillId: number }[]; project: { publicId: string } | null }
type AppRow = { publicId: string; status: string; proposedRate: string | null; currencyCode: string; createdAt: string; freelancer: { user: { fullName: string }; experienceYears: number; country: string }; [k: string]: unknown };

export default function JobEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useCan();
  const isNew = id === 'new';
  const { data, error } = useApi<Job>(isNew ? null : `/admin/jobs/${id}`);
  const cats = useApi<Paged<{ id: number; name: string }>>('/admin/job-categories', { pageSize: 100 });
  const skills = useApi<Paged<{ id: number; name: string }>>('/admin/skills', { pageSize: 100 });
  const [v, setV] = useState<Record<string, unknown>>({ status: 'DRAFT', budgetType: 'FIXED', currencyCode: 'INR', experienceLevel: 'INTERMEDIATE', locationType: 'REMOTE', maxAssignees: 1, skillIds: [] });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (data) setV({ ...data, applicationDeadline: data.applicationDeadline?.slice(0, 10) ?? '', skillIds: data.skills.map((s) => s.skillId) });
  }, [data]);
  if (error) return <ErrorBlock message={error.message} />;
  if (!isNew && !data) return <LoadingBlock />;
  const set = (k: string, x: unknown) => setV((p) => ({ ...p, [k]: x }));
  const save = async () => {
    setBusy(true);
    const body = {
      categoryId: Number(v.categoryId), title: v.title, description: v.description, requirements: v.requirements || null, budgetType: v.budgetType,
      budgetMin: v.budgetMin ? Number(v.budgetMin) : null, budgetMax: v.budgetMax ? Number(v.budgetMax) : null, currencyCode: v.currencyCode, experienceLevel: v.experienceLevel,
      locationType: v.locationType, status: v.status, applicationDeadline: v.applicationDeadline ? new Date(String(v.applicationDeadline)).toISOString() : null, maxAssignees: Number(v.maxAssignees), skillIds: v.skillIds,
    };
    try {
      if (isNew) { const j = await apiPost<Job>('/admin/jobs', body); router.replace(`/admin/jobs/${j.publicId}`); } else await apiPatch(`/admin/jobs/${id}`, body);
      toast.success('Job saved');
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Save failed'); } finally { setBusy(false); }
  };
  const ids = (v.skillIds as number[]) ?? [];
  return (
    <>
      <PageHeader title={isNew ? 'New job' : String(v.title ?? '')} description={!isNew && <StatusBadge status={String(v.status)} />} actions={can('job.manage') && (
        <>
          {!isNew && <ConfirmAction variant="danger" label="Delete" title="Delete job?" onConfirm={async () => { await apiDelete(`/admin/jobs/${id}`); router.replace('/admin/jobs'); }} />}
          <Button onClick={save} loading={busy}>Save</Button>
        </>
      )} />
      <Card>
        <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
          <Field label="Title" htmlFor="j-title" required className="sm:col-span-2"><Input id="j-title" value={String(v.title ?? '')} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="Category" htmlFor="j-cat" required><Select id="j-cat" value={String(v.categoryId ?? '')} onChange={(e) => set('categoryId', e.target.value)}><option value="">Select…</option>{cats.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Status" htmlFor="j-status"><Select id="j-status" value={String(v.status)} onChange={(e) => set('status', e.target.value)}>{JOB_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select></Field>
          <Field label="Budget type" htmlFor="j-bt"><Select id="j-bt" value={String(v.budgetType)} onChange={(e) => set('budgetType', e.target.value)}><option value="FIXED">Fixed</option><option value="HOURLY">Hourly</option></Select></Field>
          <Field label="Currency" htmlFor="j-cur"><Select id="j-cur" value={String(v.currencyCode)} onChange={(e) => set('currencyCode', e.target.value)}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Budget min" htmlFor="j-min"><Input id="j-min" type="number" value={String(v.budgetMin ?? '')} onChange={(e) => set('budgetMin', e.target.value)} /></Field>
          <Field label="Budget max" htmlFor="j-max"><Input id="j-max" type="number" value={String(v.budgetMax ?? '')} onChange={(e) => set('budgetMax', e.target.value)} /></Field>
          <Field label="Experience level" htmlFor="j-exp"><Select id="j-exp" value={String(v.experienceLevel)} onChange={(e) => set('experienceLevel', e.target.value)}>{SKILL_LEVELS.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select></Field>
          <Field label="Location" htmlFor="j-loc"><Select id="j-loc" value={String(v.locationType)} onChange={(e) => set('locationType', e.target.value)}>{['REMOTE', 'ONSITE', 'HYBRID'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select></Field>
          <Field label="Application deadline" htmlFor="j-dl"><Input id="j-dl" type="date" value={String(v.applicationDeadline ?? '')} onChange={(e) => set('applicationDeadline', e.target.value)} /></Field>
          <Field label="Max assignees" htmlFor="j-max-a"><Input id="j-max-a" type="number" min={1} value={String(v.maxAssignees)} onChange={(e) => set('maxAssignees', e.target.value)} /></Field>
          <Field label="Skills" className="sm:col-span-2"><div className="flex flex-wrap gap-2">{skills.data?.data.map((s) => <button key={s.id} type="button" aria-pressed={ids.includes(s.id)} onClick={() => set('skillIds', ids.includes(s.id) ? ids.filter((x) => x !== s.id) : [...ids, s.id])} className={cn('rounded-full border px-3 py-1 text-xs', ids.includes(s.id) ? 'border-primary bg-primary/15' : 'border-border')}>{s.name}</button>)}</div></Field>
          <Field label="Description (Markdown)" htmlFor="j-desc" required className="sm:col-span-2"><Textarea id="j-desc" rows={10} value={String(v.description ?? '')} onChange={(e) => set('description', e.target.value)} /></Field>
          <Field label="Requirements" htmlFor="j-req" className="sm:col-span-2"><Textarea id="j-req" rows={5} value={String(v.requirements ?? '')} onChange={(e) => set('requirements', e.target.value)} /></Field>
        </CardContent>
      </Card>
      {!isNew && (
        <Card className="mt-6">
          <CardHeader><CardTitle>Applicants</CardTitle></CardHeader>
          <CardContent>
            <DataTable<AppRow> endpoint="/admin/applications" extraQuery={{ jobId: id }} rowHref={(r) => `/admin/applications/${r.publicId}`} emptyTitle="No applications yet" columns={[
              { key: 'name', header: 'Freelancer', render: (r) => <span className="font-medium">{r.freelancer.user.fullName}</span> },
              { key: 'exp', header: 'Experience', render: (r) => `${r.freelancer.experienceYears}y · ${r.freelancer.country}`, hideOnMobile: true },
              { key: 'rate', header: 'Proposed', render: (r) => r.proposedRate ?? '—' },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'createdAt', header: 'Applied', render: (r) => timeAgo(r.createdAt), hideOnMobile: true },
            ]} />
          </CardContent>
        </Card>
      )}
    </>
  );
}
