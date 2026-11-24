'use client';

import { ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FileList } from '@/components/dashboard/files';
import { FormDialog } from '@/components/dashboard/form-dialog';
import { CURRENCY_OPTIONS } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

interface F {
  publicId: string; headline: string | null; introduction: string | null; country: string; city: string | null; experienceYears: number; availability: string; expectedRate: string | null; rateUnit: string; currencyCode: string; portfolioUrl: string | null; approvalStatus: string; rejectionReason: string | null; approvedAt: string | null; createdAt: string;
  user: { publicId: string; fullName: string; email: string; phone: string | null; emailVerifiedAt: string | null; lastLoginAt: string | null; status: string };
  skills: { level: string; skill: { name: string } }[]; portfolioItems: { id: number; title: string; description: string | null; url: string | null }[];
  applications: { publicId: string; status: string; createdAt: string; job: { title: string } }[]; assignments: { publicId: string; title: string; status: string; agreedAmount: string; currencyCode: string }[];
  resume: { id: string; name: string; size: number; mimeType: string } | null; hasPayoutDetails: boolean;
}

export default function FreelancerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const can = useCan();
  const { data: f, error, setData } = useApi<F>(`/admin/freelancers/${id}`);
  if (error) return <ErrorBlock message={error.message} />;
  if (!f) return <LoadingBlock />;
  const manage = can('freelancer.manage');
  return (
    <>
      <PageHeader
        title={f.user.fullName}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={f.approvalStatus} />{f.headline}</span>}
        actions={
          <>
            {manage && f.approvalStatus !== 'APPROVED' && <ConfirmAction variant="primary" label="Approve" title={`Approve ${f.user.fullName}?`} description="They will be able to apply for jobs and receive assignments." onConfirm={async () => setData(await apiPost<F>(`/admin/freelancers/${id}/approve`))} disabled={!f.user.emailVerifiedAt} />}
            {manage && f.approvalStatus === 'PENDING' && <ConfirmAction variant="danger" label="Reject" title="Reject application" reason={{ label: 'Reason (shared with the applicant)', required: true, multiline: true }} onConfirm={async (reason) => setData(await apiPost<F>(`/admin/freelancers/${id}/reject`, { reason }))} />}
            {manage && f.approvalStatus === 'APPROVED' && <ConfirmAction variant="danger" label="Suspend" title="Suspend freelancer" reason={{ label: 'Reason', required: true }} onConfirm={async (reason) => setData(await apiPost<F>(`/admin/freelancers/${id}/suspend`, { reason }))} />}
            {can('assignment.manage') && f.approvalStatus === 'APPROVED' && (
              <FormDialog trigger="Assign work" title={`Assign work to ${f.user.fullName}`} wide initial={{ currencyCode: f.currencyCode }} fields={[
                { name: 'title', label: 'Assignment title', required: true, full: true }, { name: 'agreedAmount', label: 'Agreed amount', type: 'money', required: true }, { name: 'currencyCode', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS, required: true },
                { name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'description', label: 'Brief', type: 'textarea', full: true }, { name: 'contractTerms', label: 'Contract terms (optional — freelancer must accept)', type: 'textarea', full: true },
              ]} onSubmit={async (v) => { const a = await apiPost<{ publicId: string }>('/assignments', { ...v, freelancerId: f.publicId }); location.href = `/admin/assignments/${a.publicId}`; }} />
            )}
          </>
        }
      />
      {!f.user.emailVerifiedAt && <p className="mb-4 rounded-lg border border-warning/40 bg-warning/10 px-4 py-2 text-sm">Email not verified yet — approval is available after verification.</p>}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent className="space-y-5">
            <KeyValues items={[['Email', f.user.email], ['Phone', f.user.phone], ['Location', [f.city, f.country].filter(Boolean).join(', ')], ['Experience', `${f.experienceYears} years`], ['Availability', humanize(f.availability)], ['Expected rate', f.expectedRate ? `${formatMoney(f.expectedRate, f.currencyCode)} / ${humanize(f.rateUnit).toLowerCase()}` : '—'], ['Registered', formatDate(f.createdAt)], ['Payout details', f.hasPayoutDetails ? 'On file (encrypted)' : 'Not provided'], ...(f.rejectionReason ? [['Decision note', f.rejectionReason] as [string, string]] : [])]} />
            {f.introduction && <p className="whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm leading-relaxed">{f.introduction}</p>}
            <div className="flex flex-wrap gap-1.5">{f.skills.map((s) => <span key={s.skill.name} className="rounded-md bg-primary/10 px-2 py-1 text-xs text-primary-strong">{s.skill.name} · {humanize(s.level)}</span>)}</div>
            {f.portfolioUrl && <Button asChild variant="outline" size="sm"><a href={f.portfolioUrl} target="_blank" rel="noopener noreferrer"><ExternalLink />Portfolio</a></Button>}
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Resume</CardTitle></CardHeader><CardContent>{f.resume ? <FileList files={[f.resume]} /> : <EmptyState title="No resume uploaded" />}</CardContent></Card>
          <Card><CardHeader><CardTitle>Portfolio items</CardTitle></CardHeader><CardContent>{f.portfolioItems.length ? <ul className="space-y-2 text-sm">{f.portfolioItems.map((p) => <li key={p.id}>{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-strong hover:underline">{p.title}</a> : <span className="font-medium">{p.title}</span>}{p.description && <p className="text-xs text-muted-foreground">{p.description}</p>}</li>)}</ul> : <EmptyState title="None yet" />}</CardContent></Card>
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Applications</CardTitle></CardHeader><CardContent>{f.applications.length ? <ul className="divide-y divide-border">{f.applications.map((a) => <li key={a.publicId}><Link href={`/admin/applications/${a.publicId}`} className="flex items-center justify-between py-2.5 text-sm"><span>{a.job.title}</span><StatusBadge status={a.status} /></Link></li>)}</ul> : <EmptyState title="No applications" />}</CardContent></Card>
        <Card><CardHeader><CardTitle>Assignments</CardTitle></CardHeader><CardContent>{f.assignments.length ? <ul className="divide-y divide-border">{f.assignments.map((a) => <li key={a.publicId}><Link href={`/admin/assignments/${a.publicId}`} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="truncate">{a.title}</span><span>{formatMoney(a.agreedAmount, a.currencyCode)}</span><StatusBadge status={a.status} /></Link></li>)}</ul> : <EmptyState title="No assignments" />}</CardContent></Card>
      </div>
    </>
  );
}
