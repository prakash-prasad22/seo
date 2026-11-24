'use client';

import { SUPPORTED_CURRENCIES } from '@tsr/shared';
import { Briefcase, Clock, MapPin } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useCan } from '@/components/dashboard/session';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Badge, Card, EmptyState, StatusBadge } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog, DialogContent } from '@/components/ui/overlays';
import { ApiError, apiPost } from '@/lib/api-client';
import { jobBudget } from '@/lib/jobs';
import { formatDate, humanize } from '@/lib/utils';

interface JobRow { publicId: string; title: string; slug: string; excerpt: string; budgetType: string; budgetMin: string | null; budgetMax: string | null; currencyCode: string; experienceLevel: string; locationType: string; applicationDeadline: string | null; category: { name: string }; skills: { skill: { name: string } }[]; myApplication: { publicId: string; status: string } | null }

function Jobs() {
  const can = useCan();
  const params = useSearchParams();
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const { data, loading, reload } = useApi<Paged<JobRow>>('/portal/freelancer/jobs', { search: q, pageSize: 50 });
  const [applyTo, setApplyTo] = useState<JobRow | null>(null);
  useEffect(() => { const t = setTimeout(() => setQ(search), 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => {
    const id = params.get('apply');
    if (id && data) { const j = data.data.find((x) => x.publicId === id); if (j && !j.myApplication) setApplyTo(j); }
  }, [params, data]);
  const canApply = can('job.apply');
  return (
    <>
      <PageHeader title="Browse jobs" description={canApply ? 'Apply to projects that match your skills. You can apply once per job.' : 'You can browse jobs now. Applying unlocks once your profile is approved.'} />
      <Input className="mb-5 max-w-md" placeholder="Search jobs…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search jobs" />
      {loading && !data ? <LoadingBlock /> : !data?.data.length ? <EmptyState title="No open jobs right now" description="We'll notify you when new work is posted." /> : (
        <ul className="space-y-4">
          {data.data.map((j) => (
            <li key={j.publicId}>
              <Card className="p-5 transition-all hover:border-primary/50">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <Badge tone="cyan">{j.category.name}</Badge>
                    <h2 className="mt-2 text-lg font-bold">{j.title}</h2>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{j.excerpt}</p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><MapPin className="size-3.5" />{humanize(j.locationType)}</span>
                      <span className="flex items-center gap-1"><Briefcase className="size-3.5" />{humanize(j.experienceLevel)}</span>
                      {j.applicationDeadline && <span className="flex items-center gap-1"><Clock className="size-3.5" />Apply by {formatDate(j.applicationDeadline)}</span>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">{j.skills.map((s) => <span key={s.skill.name} className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{s.skill.name}</span>)}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
                    <span className="font-semibold">{jobBudget(j)}</span>
                    {j.myApplication ? <StatusBadge status={j.myApplication.status} /> : <Button size="sm" disabled={!canApply} onClick={() => setApplyTo(j)}>Apply</Button>}
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {applyTo && <ApplyDialog job={applyTo} onClose={() => setApplyTo(null)} onDone={() => { setApplyTo(null); void reload(); }} />}
    </>
  );
}

function ApplyDialog({ job, onClose, onDone }: { job: JobRow; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ coverLetter: '', proposedRate: '', currencyCode: job.currencyCode, estimatedDays: '' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await apiPost(`/portal/freelancer/jobs/${job.publicId}/apply`, { coverLetter: f.coverLetter, proposedRate: f.proposedRate ? Number(f.proposedRate) : undefined, currencyCode: f.currencyCode, estimatedDays: f.estimatedDays ? Number(f.estimatedDays) : undefined });
      toast.success('Application submitted');
      onDone();
    } catch (e) { toast.error(e instanceof ApiError ? e.message : 'Could not apply'); } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`Apply: ${job.title}`} description={`Budget ${jobBudget(job)}`}>
        <div className="space-y-4">
          <Field label="Cover letter" htmlFor="ap-cl" required hint={`${f.coverLetter.length}/50 minimum`}><Textarea id="ap-cl" rows={6} value={f.coverLetter} onChange={(e) => setF({ ...f, coverLetter: e.target.value })} placeholder="Why are you a great fit? Mention relevant experience and your approach." /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Your rate" htmlFor="ap-rate"><Input id="ap-rate" type="number" value={f.proposedRate} onChange={(e) => setF({ ...f, proposedRate: e.target.value })} /></Field>
            <Field label="Currency" htmlFor="ap-cur"><Select id="ap-cur" value={f.currencyCode} onChange={(e) => setF({ ...f, currencyCode: e.target.value })}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
            <Field label="Days needed" htmlFor="ap-days"><Input id="ap-days" type="number" min={1} value={f.estimatedDays} onChange={(e) => setF({ ...f, estimatedDays: e.target.value })} /></Field>
          </div>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={busy} disabled={f.coverLetter.trim().length < 50}>Submit application</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function FreelancerJobsPage() {
  return <Suspense><Jobs /></Suspense>;
}
