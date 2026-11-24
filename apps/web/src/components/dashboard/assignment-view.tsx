'use client';

import { ASSIGNMENT_STATUSES } from '@tsr/shared';
import { CheckCircle2, ExternalLink, FileSignature, Play, RotateCcw, Send } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { FileList, FileUploader, type FileItem } from './files';
import { FormDialog } from './form-dialog';
import { useApi } from './use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader, withToast } from './widgets';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { apiPatch, apiPost, errorMessage } from '@/lib/api-client';
import { formatDate, formatDateTime, formatMoney, humanize } from '@/lib/utils';

interface Submission { publicId: string; version: number; notes: string | null; deliverableUrl: string | null; status: string; reviewNote: string | null; createdAt: string; reviewedAt: string | null; files: FileItem[]; revisions: { id: number; reason: string; createdAt: string }[]; task: { title: string } | null }
interface Assignment {
  publicId: string; title: string; description: string | null; agreedAmount: string; currencyCode: string; dueDate: string | null; status: string; startedAt: string | null; completedAt: string | null; paidAmount: number; canManage: boolean;
  freelancer: { publicId: string; user: { fullName: string; email: string } }; job: { publicId: string; title: string } | null; project: { publicId: string; name: string } | null;
  contract: { publicId: string; terms: string; amount: string; currencyCode: string; status: string; sentAt: string | null; respondedAt: string | null } | null;
  submissions: Submission[];
  payoutItems: { amount: string; payout: { publicId: string; status: string; paidAt: string | null } }[];
} 

export function AssignmentView({ id, mode }: { id: string; mode: 'admin' | 'freelancer' }) {
  const { data: a, error, setData } = useApi<Assignment>(`/assignments/${id}`);
  if (error) return <ErrorBlock message={error.message} />;
  if (!a) return <LoadingBlock />;
  const admin = mode === 'admin' && a.canManage;
  const contractPending = a.contract?.status === 'SENT';
  const canSubmit = mode === 'freelancer' && ['ASSIGNED', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(a.status) && (!a.contract || a.contract.status === 'ACCEPTED');

  return (
    <>
      <PageHeader
        title={a.title}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={a.status} />{formatMoney(a.agreedAmount, a.currencyCode)} · due {formatDate(a.dueDate)}{mode === 'admin' && <> · {a.freelancer.user.fullName}</>}</span>}
        actions={
          <>
            {admin && (
              <Select className="h-9 w-48" value={a.status} aria-label="Assignment status" onChange={(e) => withToast(async () => setData(await apiPatch<Assignment>(`/assignments/${id}`, { status: e.target.value })), 'Status updated')}>
                {ASSIGNMENT_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
              </Select>
            )}
            {admin && (!a.contract || ['DRAFT', 'DECLINED'].includes(a.contract.status)) && (
              <FormDialog trigger={<><FileSignature />Send contract</>} triggerVariant="outline" title="Send contract" wide initial={{ terms: a.contract?.terms }} fields={[{ name: 'terms', label: 'Contract terms', type: 'textarea', required: true, full: true }, { name: 'startDate', label: 'Start date', type: 'date' }, { name: 'endDate', label: 'End date', type: 'date' }]} onSubmit={async (v) => setData(await apiPost<Assignment>(`/assignments/${id}/contract`, v))} />
            )}
            {mode === 'freelancer' && a.status === 'ASSIGNED' && (!a.contract || a.contract.status === 'ACCEPTED') && <Button onClick={() => withToast(async () => setData(await apiPost<Assignment>(`/assignments/${id}/start`)), 'Work started')}><Play />Start work</Button>}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          {a.contract && (
            <Card className={contractPending && mode === 'freelancer' ? 'border-primary' : undefined}>
              <CardHeader className="flex-row items-center justify-between"><CardTitle>Contract</CardTitle><StatusBadge status={a.contract.status} /></CardHeader>
              <CardContent className="space-y-4">
                <p className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm leading-relaxed">{a.contract.terms}</p>
                <p className="text-xs text-muted-foreground">Amount {formatMoney(a.contract.amount, a.contract.currencyCode)} · sent {formatDateTime(a.contract.sentAt)}{a.contract.respondedAt ? ` · responded ${formatDateTime(a.contract.respondedAt)}` : ''}</p>
                {mode === 'freelancer' && contractPending && (
                  <div className="flex gap-2">
                    <ConfirmAction variant="primary" size="md" label="Accept contract" title="Accept this contract?" description="Your acceptance is recorded with a timestamp and IP address." onConfirm={async () => setData(await apiPost<Assignment>(`/assignments/${id}/contract/accept`))} />
                    <ConfirmAction size="md" label="Decline" title="Decline this contract?" onConfirm={async () => setData(await apiPost<Assignment>(`/assignments/${id}/contract/decline`))} />
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {a.description && <Card><CardHeader><CardTitle>Brief</CardTitle></CardHeader><CardContent><p className="whitespace-pre-wrap text-sm leading-relaxed">{a.description}</p></CardContent></Card>}
          {canSubmit && <SubmitWork id={id} onDone={setData} revision={a.status === 'REVISION_REQUESTED' ? a.submissions[0]?.revisions.at(-1)?.reason : undefined} />}
          <Card>
            <CardHeader><CardTitle>Submissions</CardTitle></CardHeader>
            <CardContent>
              {a.submissions.length ? (
                <ol className="space-y-4">
                  {a.submissions.map((s) => (
                    <li key={s.publicId} className="rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">Version {s.version} <span className="text-xs font-normal text-muted-foreground">{formatDateTime(s.createdAt)}</span></p><StatusBadge status={s.status} /></div>
                      {s.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{s.notes}</p>}
                      {s.deliverableUrl && <a href={s.deliverableUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-primary-strong hover:underline"><ExternalLink className="size-3.5" />Deliverable link</a>}
                      {s.files.length > 0 && <div className="mt-3"><FileList files={s.files} /></div>}
                      {s.revisions.map((r) => <p key={r.id} className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"><b>Revision requested:</b> {r.reason}</p>)}
                      {s.reviewNote && s.status === 'APPROVED' && <p className="mt-3 rounded-lg bg-success/10 p-3 text-sm"><b>Approved:</b> {s.reviewNote}</p>}
                      {admin && s.status === 'SUBMITTED' && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          <ConfirmAction variant="primary" icon={<CheckCircle2 />} label="Approve" title="Approve this submission?" description="The assignment will be marked completed and becomes eligible for payout." reason={{ label: 'Feedback (optional)', multiline: true }} onConfirm={async (note) => setData(await apiPost<Assignment>(`/submissions/${s.publicId}/approve`, { note: note || undefined }))} />
                          <ConfirmAction icon={<RotateCcw />} label="Request revision" title="Request a revision" reason={{ label: 'What needs to change?', required: true, multiline: true }} onConfirm={async (reason) => setData(await apiPost<Assignment>(`/submissions/${s.publicId}/request-revision`, { reason }))} />
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              ) : <EmptyState title="No submissions yet" />}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent>
              <KeyValues className="sm:grid-cols-1" items={[
                ...(mode === 'admin' ? [['Freelancer', <Link key="f" href={`/admin/freelancers/${a.freelancer.publicId}`} className="text-primary-strong hover:underline">{a.freelancer.user.fullName}</Link>] as [string, React.ReactNode]] : []),
                ['Job', a.job?.title], ['Project', a.project?.name], ['Agreed amount', formatMoney(a.agreedAmount, a.currencyCode)], ['Paid so far', formatMoney(a.paidAmount, a.currencyCode)],
                ['Started', formatDate(a.startedAt)], ['Completed', formatDate(a.completedAt)],
              ]} />
            </CardContent>
          </Card>
          {a.payoutItems.length > 0 && (
            <Card><CardHeader><CardTitle>Payouts</CardTitle></CardHeader><CardContent><ul className="space-y-2 text-sm">{a.payoutItems.map((p) => <li key={p.payout.publicId} className="flex items-center justify-between"><span>{formatMoney(p.amount, a.currencyCode)}</span><StatusBadge status={p.payout.status} /></li>)}</ul></CardContent></Card>
          )}
          {mode === 'freelancer' && contractPending && <Badge tone="amber">Accept the contract to begin</Badge>}
        </div>
      </div>
    </>
  );
}

function SubmitWork({ id, onDone, revision }: { id: string; onDone: (a: Assignment) => void; revision?: string }) {
  const [notes, setNotes] = useState('');
  const [url, setUrl] = useState('');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      onDone(await apiPost<Assignment>(`/assignments/${id}/submissions`, { notes, deliverableUrl: url || undefined, fileIds: files.map((f) => f.id) }));
      setNotes(''); setUrl(''); setFiles([]);
      toast.success('Work submitted for review');
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Card className="border-primary/50">
      <CardHeader><CardTitle>{revision ? 'Submit revised work' : 'Submit work'}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {revision && <p className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"><b>Requested changes:</b> {revision}</p>}
        <Field label="Notes for the reviewer" htmlFor="sw-notes" required><Textarea id="sw-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <Field label="Deliverable link (optional)" htmlFor="sw-url"><Input id="sw-url" type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
        <FileUploader category="SUBMISSION" onUploaded={(f) => setFiles((x) => [...x, f])} />
        <FileList files={files} onRemoved={(fid) => setFiles((x) => x.filter((f) => f.id !== fid))} />
        <Button onClick={submit} loading={busy} disabled={notes.trim().length < 5}><Send />Submit for review</Button>
      </CardContent>
    </Card>
  );
}
