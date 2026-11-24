'use client';

import { MILESTONE_STATUSES, PRIORITIES, PROJECT_STATUSES, TASK_STATUSES } from '@tsr/shared';
import { CalendarDays, CheckCircle2, Circle, Flag, Plus, Trash2, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { FileList, FileUploader, type FileItem } from './files';
import { FormDialog, opts } from './form-dialog';
import { useFreelancerOptions, useStaffOptions } from './lookups';
import { useSession } from './session';
import { ProjectMessages } from './threads';
import { useApi, type Paged } from './use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader, Progress, withToast } from './widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { Select } from '@/components/ui/form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/overlays';
import { apiDelete, apiPatch, apiPost } from '@/lib/api-client';
import { cn, formatDate, formatMoney, humanize } from '@/lib/utils';

interface Task { publicId: string; title: string; description: string | null; status: string; priority: string; dueDate: string | null; isClientVisible: boolean; milestone: { publicId: string; title: string } | null; assignments: { user: { publicId: string; fullName: string } }[] }
export interface ProjectDetail {
  publicId: string; code: string; name: string; description: string | null; status: string; priority: string; progress: number; startDate: string | null; dueDate: string | null; completedAt: string | null; budget?: string | null; currencyCode: string | null; canManage: boolean;
  client: { publicId: string; companyName: string }; clientService: { service: { name: string } } | null; manager: { publicId: string; fullName: string; email: string } | null;
  members?: { role: string; user: { publicId: string; fullName: string; userType: string } }[];
  milestones: { publicId: string; title: string; description: string | null; dueDate: string | null; status: string }[];
  tasks: Task[];
}

export function ProjectView({ id, mode }: { id: string; mode: 'admin' | 'client' | 'freelancer' }) {
  const user = useSession();
  const { data: p, error, setData } = useApi<ProjectDetail>(`/projects/${id}`);
  const files = useApi<FileItem[]>(`/files/project/${id}`);
  const reports = useApi<Paged<{ publicId: string; title: string; type: string; status: string; publishedAt: string | null }>>(mode !== 'freelancer' ? '/reports' : null, { projectId: id, pageSize: 50 });
  const staff = useStaffOptions(mode === 'admin');
  const freelancerProfiles = useFreelancerOptions(mode === 'admin');
  const [reviewOpen] = useState(false);
  if (error) return <ErrorBlock message={error.message} />;
  if (!p) return <LoadingBlock />;
  const manage = p.canManage && mode === 'admin';
  const refresh = (x: ProjectDetail) => setData(x);
  const reportBase = mode === 'admin' ? '/admin/reports' : '/client/reports';

  return (
    <>
      <PageHeader
        title={p.name}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={p.status} /><span>{p.code}</span>·<span>{p.client.companyName}</span>{p.clientService && <>· <span>{p.clientService.service.name}</span></>}</span>}
        actions={
          <>
            {manage && (
              <FormDialog trigger="Edit project" triggerVariant="outline" title="Edit project" wide initial={{ name: p.name, description: p.description, status: p.status, priority: p.priority, startDate: p.startDate?.slice(0, 10), dueDate: p.dueDate?.slice(0, 10), managerId: p.manager?.publicId, budget: p.budget }} fields={[
                { name: 'name', label: 'Name', required: true, full: true }, { name: 'status', label: 'Status', type: 'select', options: opts(PROJECT_STATUSES, humanize) }, { name: 'priority', label: 'Priority', type: 'select', options: opts(PRIORITIES, humanize) },
                { name: 'startDate', label: 'Start date', type: 'date' }, { name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'managerId', label: 'Project manager', type: 'select', options: staff }, { name: 'budget', label: `Budget (${p.currencyCode ?? ''})`, type: 'money' },
                { name: 'description', label: 'Description', type: 'textarea', full: true },
              ]} onSubmit={async (v) => refresh(await apiPatch<ProjectDetail>(`/projects/${id}`, v))} />
            )}
            {mode === 'client' && p.status === 'CLIENT_REVIEW' && <ClientReview id={id} onDone={refresh} open={reviewOpen} />}
          </>
        }
      />

      <div className="mb-6 grid gap-4 md:grid-cols-4">
        <Card className="p-5 md:col-span-2"><p className="text-xs font-semibold uppercase text-muted-foreground">Progress</p><div className="mt-3"><Progress value={p.progress} /></div><p className="mt-2 text-xs text-muted-foreground">{p.tasks.filter((t) => t.status === 'DONE').length} of {p.tasks.filter((t) => t.status !== 'CANCELLED').length} tasks complete</p></Card>
        <Card className="p-5"><p className="text-xs font-semibold uppercase text-muted-foreground">Timeline</p><p className="mt-2 flex items-center gap-2 text-sm"><CalendarDays className="size-4 text-primary" />{formatDate(p.startDate)} → {formatDate(p.dueDate)}</p></Card>
        <Card className="p-5"><p className="text-xs font-semibold uppercase text-muted-foreground">Project manager</p><p className="mt-2 text-sm font-medium">{p.manager?.fullName ?? 'Unassigned'}</p>{mode === 'client' && p.manager && <a href={`mailto:${p.manager.email}`} className="text-xs text-primary-strong hover:underline">{p.manager.email}</a>}</Card>
      </div>

      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="milestones">Milestones</TabsTrigger>
          <TabsTrigger value="files">Files</TabsTrigger>
          {mode !== 'freelancer' && <TabsTrigger value="reports">Reports</TabsTrigger>}
          <TabsTrigger value="messages">Messages</TabsTrigger>
          {mode === 'admin' && <TabsTrigger value="team">Team</TabsTrigger>}
          <TabsTrigger value="overview">Overview</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks">
          {manage && (
            <div className="mb-4 flex justify-end">
              <FormDialog trigger={<><Plus />Add task</>} title="New task" wide initial={{ isClientVisible: true, priority: 'MEDIUM' }} fields={[
                { name: 'title', label: 'Title', required: true, full: true }, { name: 'milestoneId', label: 'Milestone', type: 'select', options: p.milestones.map((m) => ({ value: m.publicId, label: m.title })) },
                { name: 'priority', label: 'Priority', type: 'select', options: opts(PRIORITIES, humanize) }, { name: 'dueDate', label: 'Due date', type: 'date' },
                { name: 'assignee', label: 'Assign to', type: 'select', options: [...staff, ...freelancerProfiles.map((f) => ({ value: f.userId, label: `${f.label} (freelancer)` }))] },
                { name: 'isClientVisible', label: 'Visible to client', type: 'checkbox' }, { name: 'description', label: 'Description', type: 'textarea', full: true },
              ]} onSubmit={async ({ assignee, ...v }) => refresh(await apiPost<ProjectDetail>(`/projects/${id}/tasks`, { ...v, assigneeIds: assignee ? [assignee] : [] }))} />
            </div>
          )}
          <TaskBoard tasks={p.tasks} manage={manage} myId={user.id} mode={mode} onChange={refresh} />
        </TabsContent>

        <TabsContent value="milestones">
          {manage && <div className="mb-4 flex justify-end"><FormDialog trigger={<><Flag />Add milestone</>} title="New milestone" fields={[{ name: 'title', label: 'Title', required: true }, { name: 'dueDate', label: 'Due date', type: 'date' }, { name: 'description', label: 'Description', type: 'textarea' }]} onSubmit={async (v) => refresh(await apiPost<ProjectDetail>(`/projects/${id}/milestones`, v))} /></div>}
          {p.milestones.length ? (
            <ol className="space-y-3">
              {p.milestones.map((m) => (
                <li key={m.publicId}>
                  <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      {m.status === 'COMPLETED' ? <CheckCircle2 className="mt-0.5 size-5 text-success" /> : <Circle className="mt-0.5 size-5 text-muted-foreground" />}
                      <div><p className="font-medium">{m.title}</p><p className="text-xs text-muted-foreground">Due {formatDate(m.dueDate)}{m.description ? ` · ${m.description}` : ''}</p></div>
                    </div>
                    {manage ? (
                      <div className="flex items-center gap-2">
                        <Select className="h-8 w-36" value={m.status} onChange={(e) => withToast(async () => refresh(await apiPatch<ProjectDetail>(`/milestones/${m.publicId}`, { status: e.target.value })), 'Milestone updated')} aria-label="Milestone status">{MILESTONE_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select>
                        <Button variant="ghost" size="icon" aria-label="Delete milestone" onClick={() => withToast(async () => refresh(await apiDelete<ProjectDetail>(`/milestones/${m.publicId}`)), 'Deleted')}><Trash2 className="text-danger" /></Button>
                      </div>
                    ) : <StatusBadge status={m.status} />}
                  </Card>
                </li>
              ))}
            </ol>
          ) : <EmptyState title="No milestones yet" />}
        </TabsContent>

        <TabsContent value="files">
          <div className="space-y-4">
            <FileUploader category="PROJECT_FILE" projectId={id} onUploaded={() => files.reload()} />
            <FileList files={files.data ?? []} onRemoved={() => files.reload()} canDelete={() => manage} />
          </div>
        </TabsContent>

        {mode !== 'freelancer' && (
          <TabsContent value="reports">
            {mode === 'admin' && <div className="mb-4 flex justify-end"><Button asChild size="sm"><Link href={`/admin/reports/new?project=${id}`}><Plus />New report</Link></Button></div>}
            {reports.data?.data.length ? (
              <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                {reports.data.data.map((r) => <li key={r.publicId}><Link href={`${reportBase}/${r.publicId}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-muted"><span className="font-medium">{r.title}</span><span className="flex items-center gap-2 text-muted-foreground">{humanize(r.type)}<StatusBadge status={r.status} /></span></Link></li>)}
              </ul>
            ) : <EmptyState title="No reports yet" />}
          </TabsContent>
        )}

        <TabsContent value="messages"><ProjectMessages projectId={id} /></TabsContent>

        {mode === 'admin' && (
          <TabsContent value="team">
            <Card>
              <CardHeader className="flex-row items-center justify-between"><CardTitle>Team members</CardTitle>
                {manage && <FormDialog trigger={<><UserPlus />Add member</>} triggerVariant="outline" title="Add team member" fields={[{ name: 'userId', label: 'Person', type: 'select', required: true, options: [...staff] }, { name: 'role', label: 'Role', type: 'select', options: opts(['MANAGER', 'MEMBER', 'VIEWER'], humanize) }]} onSubmit={async (v) => refresh(await apiPost<ProjectDetail>(`/projects/${id}/members`, v))} />}
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {(p.members ?? []).map((m) => (
                    <li key={m.user.publicId} className="flex items-center justify-between py-3 text-sm">
                      <span><span className="font-medium">{m.user.fullName}</span> <span className="text-xs text-muted-foreground">{humanize(m.role)} · {humanize(m.user.userType)}</span></span>
                      {manage && <ConfirmAction label="Remove" title={`Remove ${m.user.fullName}?`} onConfirm={async () => refresh(await apiDelete<ProjectDetail>(`/projects/${id}/members/${m.user.publicId}`))} />}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="overview">
          <Card className="p-5">
            <KeyValues items={[['Client', p.client.companyName], ['Service', p.clientService?.service.name], ['Priority', humanize(p.priority)], ['Completed', formatDate(p.completedAt)], ...(p.budget !== undefined ? [['Budget', p.budget ? formatMoney(p.budget, p.currencyCode ?? 'INR') : '—'] as [string, string]] : [])]} />
            {p.description && <p className="mt-5 whitespace-pre-wrap text-sm leading-relaxed">{p.description}</p>}
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

const COLUMNS = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'REVISION_REQUESTED', 'DONE'] as const;

function TaskBoard({ tasks, manage, myId, mode, onChange }: { tasks: Task[]; manage: boolean; myId: string; mode: string; onChange: (p: ProjectDetail) => void }) {
  if (!tasks.length) return <EmptyState title="No tasks yet" />;
  return (
    <div className="grid gap-4 overflow-x-auto md:grid-cols-5">
      {COLUMNS.map((col) => {
        const list = tasks.filter((t) => t.status === col);
        return (
          <div key={col} className="min-w-56 rounded-xl border border-border bg-muted/40 p-3">
            <p className="mb-3 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-muted-foreground">{humanize(col)}<span className="rounded-full bg-background px-2 py-0.5">{list.length}</span></p>
            <ul className="space-y-2">
              {list.map((t) => {
                const mine = t.assignments.some((a) => a.user.publicId === myId);
                const canMove = manage || (mode === 'freelancer' && mine);
                return (
                  <li key={t.publicId} className="rounded-lg border border-border bg-card p-3 text-sm shadow-sm transition-shadow hover:shadow-md">
                    <p className="font-medium leading-snug">{t.title}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <StatusBadge status={t.priority} />
                      {t.dueDate && <span>Due {formatDate(t.dueDate)}</span>}
                      {!t.isClientVisible && mode === 'admin' && <span className="text-amber-600">Internal</span>}
                    </div>
                    {t.assignments.length > 0 && <p className="mt-1.5 text-xs text-muted-foreground">{t.assignments.map((a) => a.user.fullName).join(', ')}</p>}
                    {canMove && (
                      <div className="mt-2 flex items-center gap-1">
                        <Select className={cn('h-7 text-xs')} value={t.status} aria-label={`Status for ${t.title}`} onChange={(e) => withToast(async () => onChange(await apiPatch<ProjectDetail>(`/tasks/${t.publicId}`, { status: e.target.value })), 'Task updated')}>
                          {(manage ? TASK_STATUSES : (['IN_PROGRESS', 'IN_REVIEW'] as const)).map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                          {!manage && !['IN_PROGRESS', 'IN_REVIEW'].includes(t.status) && <option value={t.status} disabled>{humanize(t.status)}</option>}
                        </Select>
                        {manage && <Button variant="ghost" size="icon" className="size-7" aria-label="Delete task" onClick={() => confirm('Delete task?') && withToast(async () => onChange(await apiDelete<ProjectDetail>(`/tasks/${t.publicId}`)), 'Task deleted')}><Trash2 className="size-3.5 text-danger" /></Button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function ClientReview({ id, onDone }: { id: string; onDone: (p: ProjectDetail) => void; open: boolean }) {
  return (
    <>
      <ConfirmAction variant="primary" size="md" label="Approve & complete" title="Approve this project?" description="This marks the project as completed." onConfirm={async (note) => onDone(await apiPost<ProjectDetail>(`/projects/${id}/client-review`, { decision: 'approve', note: note || undefined }))} reason={{ label: 'Feedback (optional)', multiline: true }} confirmLabel="Approve" />
      <ConfirmAction size="md" label="Request changes" title="Request changes" onConfirm={async (note) => onDone(await apiPost<ProjectDetail>(`/projects/${id}/client-review`, { decision: 'changes', note }))} reason={{ label: 'What should change?', required: true, multiline: true }} confirmLabel="Send request" />
    </>
  );
}
