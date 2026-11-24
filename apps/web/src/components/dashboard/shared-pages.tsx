'use client';

import { passwordSchema, PRIORITIES, TICKET_CATEGORIES } from '@tsr/shared';
import { Bell, CheckCheck, LifeBuoy, Monitor, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/overlays';
import { apiDelete, apiGet, apiPatch, apiPost, apiPut, errorMessage } from '@/lib/api-client';
import { cn, formatDateTime, humanize, timeAgo } from '@/lib/utils';
import { DataTable } from './data-table';
import { useSession } from './session';
import { TicketThread } from './threads';
import { useApi, type Paged } from './use-api';
import { ErrorBlock, KeyValues, LoadingBlock, PageHeader } from './widgets';

// ---------------------------------------------------------------- Notifications
interface Note { publicId: string; type: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string }

export function NotificationsPage() {
  const router = useRouter();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { data, reload, loading } = useApi<Paged<Note> & { unread: number }>('/notifications', { pageSize: 50, unread: unreadOnly || undefined });
  const open = async (n: Note) => {
    if (!n.readAt) await apiPost(`/notifications/${n.publicId}/read`).catch(() => undefined);
    if (n.link) router.push(n.link);
    else void reload();
  };
  return (
    <>
      <PageHeader title="Notifications" description={data ? `${data.unread} unread` : undefined} actions={
        <>
          <Button variant="outline" size="sm" onClick={() => setUnreadOnly((v) => !v)}>{unreadOnly ? 'Show all' : 'Unread only'}</Button>
          <Button size="sm" onClick={async () => { await apiPost('/notifications/read-all'); await reload(); }}><CheckCheck />Mark all read</Button>
        </>
      } />
      {loading && !data ? <LoadingBlock /> : !data?.data.length ? <EmptyState icon={<Bell className="size-8" />} title="You're all caught up" /> : (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {data.data.map((n) => (
            <li key={n.publicId}>
              <button onClick={() => open(n)} className={cn('flex w-full items-start gap-3 px-5 py-4 text-left transition-colors hover:bg-muted', !n.readAt && 'bg-primary/5')}>
                <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-primary')} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{n.title}</span>
                  {n.body && <span className="block truncate text-sm text-muted-foreground">{n.body}</span>}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(n.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Profile & security
interface SessionRow { publicId: string; ipAddress: string | null; userAgent: string | null; lastSeenAt: string; current: boolean }
interface Pref { eventType: string; channel: 'EMAIL' | 'IN_APP'; enabled: boolean }

export function ProfileSecurityPage({ extra }: { extra?: React.ReactNode }) {
  const user = useSession();
  const router = useRouter();
  const [name, setName] = useState(user.fullName);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const sessions = useApi<SessionRow[]>('/auth/sessions');
  const prefs = useApi<Pref[]>('/notifications/preferences');

  const saveName = async () => {
    try { await apiPatch('/auth/profile', { fullName: name }); toast.success('Profile updated'); router.refresh(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const changePw = async () => {
    const check = passwordSchema.safeParse(pw.newPassword);
    if (!check.success) return toast.error(check.error.issues[0].message);
    try { await apiPost('/auth/change-password', pw); setPw({ currentPassword: '', newPassword: '' }); toast.success('Password changed. Other sessions were signed out.'); void sessions.reload(); } catch (e) { toast.error(errorMessage(e)); }
  };
  const togglePref = async (p: Pref) => {
    const next = prefs.data!.map((x) => (x.eventType === p.eventType && x.channel === p.channel ? { ...x, enabled: !x.enabled } : x));
    prefs.setData(next);
    try { await apiPut('/notifications/preferences', { preferences: [{ ...p, enabled: !p.enabled }] }); } catch (e) { toast.error(errorMessage(e)); void prefs.reload(); }
  };
  const events = [...new Set((prefs.data ?? []).map((p) => p.eventType))];

  return (
    <>
      <PageHeader title="Profile & security" />
      {!user.emailVerified && <VerifyBanner />}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Account</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <KeyValues items={[['Email', user.email], ['Role', user.roles.map(humanize).join(', ')]]} />
            <Field label="Full name" htmlFor="pf-name"><Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Button onClick={saveName} disabled={name.trim().length < 2}>Save</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Change password</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Current password" htmlFor="pf-cur"><Input id="pf-cur" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
            <Field label="New password" htmlFor="pf-new" hint="10+ characters with upper, lower case and a number"><Input id="pf-new" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
            <Button onClick={changePw} disabled={!pw.currentPassword || !pw.newPassword}>Update password</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Active sessions</CardTitle>
            <Button variant="outline" size="sm" onClick={async () => { const r = await apiPost<{ revoked: number }>('/auth/sessions/revoke-others'); toast.success(`Signed out ${r.revoked} other session(s)`); void sessions.reload(); }}>Sign out others</Button>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border">
              {(sessions.data ?? []).map((s) => (
                <li key={s.publicId} className="flex items-center gap-3 py-3 text-sm">
                  <Monitor className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{s.userAgent?.slice(0, 80) ?? 'Unknown device'}</p>
                    <p className="text-xs text-muted-foreground">{s.ipAddress ?? '—'} · active {timeAgo(s.lastSeenAt)}</p>
                  </div>
                  {s.current ? <span className="text-xs font-semibold text-success">This device</span> : <Button variant="ghost" size="sm" onClick={async () => { await apiDelete(`/auth/sessions/${s.publicId}`); void sessions.reload(); }}>Revoke</Button>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Notification preferences</CardTitle></CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs uppercase text-muted-foreground"><th className="py-2">Event</th><th>In-app</th><th>Email</th></tr></thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev} className="border-t border-border">
                      <td className="py-2">{humanize(ev.replace('.', ' '))}</td>
                      {(['IN_APP', 'EMAIL'] as const).map((ch) => {
                        const p = prefs.data!.find((x) => x.eventType === ev && x.channel === ch)!;
                        return <td key={ch}><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={p.enabled} onChange={() => togglePref(p)} aria-label={`${ev} ${ch}`} /></td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
      {extra}
    </>
  );
}

export function VerifyBanner() {
  const [sent, setSent] = useState(false);
  return (
    <div role="alert" className="mb-6 flex flex-col gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <span>Please verify your email address to unlock all features.</span>
      <Button size="sm" variant="outline" disabled={sent} onClick={async () => { try { await apiPost('/auth/resend-verification'); setSent(true); toast.success('Verification email sent'); } catch (e) { toast.error(errorMessage(e)); } }}>{sent ? 'Sent' : 'Resend email'}</Button>
    </div>
  );
}

// ---------------------------------------------------------------- Support tickets (portal)
interface TicketRow { publicId: string; ticketNumber: string; subject: string; category: string; priority: string; status: string; updatedAt: string; [k: string]: unknown }

export function TicketsListPage({ base, projects }: { base: string; projects?: { publicId: string; name: string }[] }) {
  const [reloadKey, setReloadKey] = useState(0);
  return (
    <>
      <PageHeader title="Support" description="Questions about your projects, billing or account." actions={<NewTicketButton projects={projects} onCreated={() => setReloadKey((k) => k + 1)} base={base} />} />
      <DataTable<TicketRow>
        endpoint="/tickets"
        reloadKey={reloadKey}
        rowHref={(r) => `${base}/${r.publicId}`}
        emptyTitle="No tickets yet"
        filters={[{ key: 'status', label: 'Status', options: ['OPEN', 'IN_PROGRESS', 'WAITING_ON_CUSTOMER', 'RESOLVED', 'CLOSED'].map((s) => ({ value: s, label: humanize(s) })) }]}
        columns={[
          { key: 'ticketNumber', header: 'Ticket' },
          { key: 'subject', header: 'Subject', render: (r) => <span className="font-medium">{r.subject}</span> },
          { key: 'category', header: 'Category', render: (r) => humanize(r.category), hideOnMobile: true },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'updatedAt', header: 'Updated', render: (r) => timeAgo(r.updatedAt), hideOnMobile: true },
        ]}
      />
    </>
  );
}

function NewTicketButton({ projects, onCreated, base }: { projects?: { publicId: string; name: string }[]; onCreated: () => void; base: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ subject: '', category: 'GENERAL', priority: 'MEDIUM', projectId: '', message: '' });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const t = await apiPost<{ publicId: string }>('/tickets', { ...f, projectId: f.projectId || undefined });
      setOpen(false);
      onCreated();
      router.push(`${base}/${t.publicId}`);
    } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button><Plus />New ticket</Button></DialogTrigger>
      <DialogContent title="New support ticket">
        <div className="space-y-4">
          <Field label="Subject" htmlFor="t-subject" required><Input id="t-subject" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" htmlFor="t-cat"><Select id="t-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}</Select></Field>
            <Field label="Priority" htmlFor="t-pri"><Select id="t-pri" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>{PRIORITIES.map((c) => <option key={c} value={c}>{humanize(c)}</option>)}</Select></Field>
          </div>
          {!!projects?.length && <Field label="Related project" htmlFor="t-proj"><Select id="t-proj" value={f.projectId} onChange={(e) => setF({ ...f, projectId: e.target.value })}><option value="">None</option>{projects.map((p) => <option key={p.publicId} value={p.publicId}>{p.name}</option>)}</Select></Field>}
          <Field label="Message" htmlFor="t-msg" required><Textarea id="t-msg" rows={5} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
          <div className="flex justify-end"><Button onClick={submit} loading={busy} disabled={f.subject.length < 4 || f.message.length < 10}>Submit ticket</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface TicketDetail { publicId: string; ticketNumber: string; subject: string; category: string; priority: string; status: string; createdAt: string; requester: { fullName: string; email: string; userType: string }; assignedTo: { publicId: string; fullName: string } | null; client: { companyName: string } | null; project: { publicId: string; name: string } | null; messages: never[] }

export function TicketDetailPage({ id, back, admin }: { id: string; back: string; admin?: React.ReactNode | ((t: TicketDetail, reload: () => void) => React.ReactNode) }) {
  const user = useSession();
  const { data, error, reload } = useApi<TicketDetail>(`/tickets/${id}`);
  if (error) return <ErrorBlock message={error.message} />;
  if (!data) return <LoadingBlock />;
  return (
    <>
      <PageHeader title={data.subject} description={<span className="flex flex-wrap items-center gap-2">{data.ticketNumber} · {formatDateTime(data.createdAt)} <StatusBadge status={data.status} /></span>} actions={
        <>
          <Button asChild variant="ghost"><Link href={back}>Back</Link></Button>
          {user.userType !== 'STAFF' && data.status !== 'CLOSED' && <Button variant="outline" onClick={async () => { await apiPost(`/tickets/${id}/close`); void reload(); }}>Close ticket</Button>}
        </>
      } />
      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <TicketThread ticket={data} onChange={reload} />
        <Card className="h-fit p-5">
          <KeyValues className="sm:grid-cols-1" items={[['Category', humanize(data.category)], ['Priority', humanize(data.priority)], ['Requester', `${data.requester.fullName} (${humanize(data.requester.userType)})`], ['Assigned to', data.assignedTo?.fullName ?? 'Unassigned'], ['Project', data.project?.name ?? '—']]} />
          {typeof admin === 'function' ? admin(data, reload) : admin}
        </Card>
      </div>
    </>
  );
}

export { LifeBuoy, apiGet };
