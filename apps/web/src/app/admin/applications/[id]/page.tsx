'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormDialog } from '@/components/dashboard/form-dialog';
import { CURRENCY_OPTIONS, useProjectOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { apiPatch, apiPost } from '@/lib/api-client';
import { formatDateTime, formatMoney, humanize } from '@/lib/utils';

interface App {
  publicId: string; status: string; coverLetter: string; proposedRate: string | null; currencyCode: string; estimatedDays: number | null; createdAt: string;
  job: { publicId: string; title: string; budgetMin: string | null; budgetMax: string | null; currencyCode: string };
  freelancer: { publicId: string; headline: string | null; introduction: string | null; experienceYears: number; country: string; city: string | null; portfolioUrl: string | null; user: { fullName: string; email: string } };
  history: { id: number; fromStatus: string | null; toStatus: string; note: string | null; createdAt: string }[];
  assignment: { publicId: string; status: string } | null;
}

export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useCan();
  const projects = useProjectOptions();
  const { data: a, error, setData } = useApi<App>(`/admin/applications/${id}`);
  if (error) return <ErrorBlock message={error.message} />;
  if (!a) return <LoadingBlock />;
  const manage = can('application.manage') && !['SELECTED', 'WITHDRAWN', 'REJECTED'].includes(a.status);
  const setStatus = async (status: string, note?: string) => setData(await apiPatch<App>(`/admin/applications/${id}/status`, { status, note }));
  return (
    <>
      <PageHeader
        title={`${a.freelancer.user.fullName} → ${a.job.title}`}
        description={<span className="flex items-center gap-2"><StatusBadge status={a.status} />Applied {formatDateTime(a.createdAt)}</span>}
        actions={
          <>
            {a.assignment && <Button asChild><Link href={`/admin/assignments/${a.assignment.publicId}`}>View assignment</Link></Button>}
            {manage && a.status === 'SUBMITTED' && <Button variant="outline" size="sm" onClick={() => setStatus('UNDER_REVIEW')}>Mark under review</Button>}
            {manage && a.status !== 'SHORTLISTED' && <Button variant="outline" size="sm" onClick={() => setStatus('SHORTLISTED')}>Shortlist</Button>}
            {manage && <ConfirmAction variant="danger" label="Reject" title="Reject application" reason={{ label: 'Note (shared with freelancer)', multiline: true }} onConfirm={(n) => setStatus('REJECTED', n || undefined)} />}
            {manage && (
              <FormDialog trigger="Select & assign" title="Select applicant" description="Creates an assignment. If you add contract terms, the freelancer must accept before starting." wide initial={{ agreedAmount: a.proposedRate ?? '', currencyCode: a.currencyCode, title: a.job.title }} fields={[
                { name: 'title', label: 'Assignment title', full: true }, { name: 'agreedAmount', label: 'Agreed amount', type: 'money', required: true }, { name: 'currencyCode', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS, required: true },
                { name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'projectId', label: 'Link to client project', type: 'select', options: projects }, { name: 'description', label: 'Brief', type: 'textarea', full: true },
                { name: 'contractTerms', label: 'Contract terms', type: 'textarea', full: true, placeholder: 'Scope, deliverables, timeline, payment terms, confidentiality…' },
              ]} onSubmit={async (v) => { const r = await apiPost<{ assignmentId: string }>(`/admin/applications/${id}/select`, v); router.push(`/admin/assignments/${r.assignmentId}`); }} submitLabel="Create assignment" />
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Cover letter</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm leading-relaxed">{a.coverLetter}</p></CardContent></Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>Freelancer</CardTitle><Button asChild variant="outline" size="sm"><Link href={`/admin/freelancers/${a.freelancer.publicId}`}>Full profile</Link></Button></CardHeader>
            <CardContent className="space-y-3">
              <KeyValues items={[['Email', a.freelancer.user.email], ['Location', [a.freelancer.city, a.freelancer.country].filter(Boolean).join(', ')], ['Experience', `${a.freelancer.experienceYears} years`], ['Portfolio', a.freelancer.portfolioUrl]]} />
              {a.freelancer.introduction && <p className="text-sm text-muted-foreground">{a.freelancer.introduction}</p>}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>Proposal</CardTitle></CardHeader><CardContent><KeyValues className="sm:grid-cols-1" items={[['Proposed rate', a.proposedRate ? formatMoney(a.proposedRate, a.currencyCode) : '—'], ['Estimated time', a.estimatedDays ? `${a.estimatedDays} days` : '—'], ['Job budget', [a.job.budgetMin, a.job.budgetMax].filter(Boolean).map((b) => formatMoney(b, a.job.currencyCode)).join(' – ') || '—']]} /></CardContent></Card>
          <Card><CardHeader><CardTitle>History</CardTitle></CardHeader><CardContent><ol className="space-y-2 text-sm">{a.history.map((h) => <li key={h.id}><span className="font-medium">{humanize(h.toStatus)}</span> <span className="text-xs text-muted-foreground">{formatDateTime(h.createdAt)}</span>{h.note && <p className="text-xs text-muted-foreground">{h.note}</p>}</li>)}</ol></CardContent></Card>
        </div>
      </div>
    </>
  );
}
