'use client';

import { ROLES, STAFF_ROLES } from '@tsr/shared';
import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable } from '@/components/dashboard/data-table';
import { useCan, useSession } from '@/components/dashboard/session';
import { PageHeader, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Badge, StatusBadge } from '@/components/ui/card';
import { Checkbox, Field, Input } from '@/components/ui/form';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/overlays';
import { apiPatch, apiPost, apiPut, errorMessage } from '@/lib/api-client';
import { formatDate, humanize, timeAgo } from '@/lib/utils';

type Row = { publicId: string; fullName: string; email: string; userType: string; status: string; emailVerifiedAt: string | null; lastLoginAt: string | null; createdAt: string; roles: { key: string; name: string }[]; [k: string]: unknown };

export default function UsersPage() {
  const can = useCan();
  const me = useSession();
  const [reloadKey, setReloadKey] = useState(0);
  const refresh = () => setReloadKey((k) => k + 1);
  const grantable = STAFF_ROLES.filter((r) => me.roles.includes('SUPER_ADMIN') || !['SUPER_ADMIN', 'ADMIN'].includes(r));
  return (
    <>
      <PageHeader title="Users" description="Staff, client and freelancer accounts. Suspending a user immediately revokes all their sessions." actions={can('user.manage') && <InviteStaff roles={grantable} onDone={refresh} />} />
      <DataTable<Row>
        endpoint="/admin/users"
        reloadKey={reloadKey}
        filters={[{ key: 'userType', label: 'Type', options: ['STAFF', 'CLIENT', 'FREELANCER'].map((t) => ({ value: t, label: humanize(t) })) }, { key: 'status', label: 'Status', options: ['ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED', 'DISABLED'].map((t) => ({ value: t, label: humanize(t) })) }]}
        columns={[
          { key: 'fullName', header: 'User', render: (r) => <span><span className="block font-medium">{r.fullName}</span><span className="text-xs text-muted-foreground">{r.email}</span></span> },
          { key: 'userType', header: 'Type', render: (r) => humanize(r.userType), hideOnMobile: true },
          { key: 'roles', header: 'Roles', render: (r) => <span className="flex flex-wrap gap-1">{r.roles.map((x) => <Badge key={x.key} tone="indigo">{x.name}</Badge>)}</span> },
          { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          { key: 'lastLoginAt', header: 'Last login', hideOnMobile: true, render: (r) => (r.lastLoginAt ? timeAgo(r.lastLoginAt) : 'Never') },
          { key: 'createdAt', header: 'Created', hideOnMobile: true, render: (r) => formatDate(r.createdAt) },
          {
            key: 'actions', header: '', render: (r) => r.publicId === me.id ? <span className="text-xs text-muted-foreground">You</span> : (
              <span className="flex gap-1">
                {can('role.manage') && r.userType === 'STAFF' && <EditRoles user={r} roles={grantable} onDone={refresh} />}
                {can('user.manage') && (r.status === 'ACTIVE' || r.status === 'PENDING_VERIFICATION'
                  ? <Button variant="ghost" size="sm" onClick={() => confirm(`Suspend ${r.fullName}? Their sessions will be revoked.`) && withToast(async () => { await apiPatch(`/admin/users/${r.publicId}`, { status: 'SUSPENDED' }); refresh(); }, 'User suspended')}>Suspend</Button>
                  : <Button variant="ghost" size="sm" onClick={() => withToast(async () => { await apiPatch(`/admin/users/${r.publicId}`, { status: 'ACTIVE' }); refresh(); }, 'User reactivated')}>Reactivate</Button>)}
              </span>
            ),
          },
        ]}
      />
    </>
  );
}

function RolePicker({ roles, value, onChange }: { roles: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {roles.map((r) => <Checkbox key={r} label={ROLES[r as keyof typeof ROLES]} checked={value.includes(r)} onChange={(e) => onChange(e.target.checked ? [...value, r] : value.filter((x) => x !== r))} />)}
    </div>
  );
}

function InviteStaff({ roles, onDone }: { roles: string[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ fullName: '', email: '', phone: '' });
  const [sel, setSel] = useState<string[]>(['CONTENT_MANAGER']);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { await apiPost('/admin/users', { ...f, phone: f.phone || undefined, roles: sel }); toast.success('Invitation sent'); setOpen(false); onDone(); } catch (e) { toast.error(errorMessage(e)); } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button size="sm"><UserPlus />Invite staff</Button></DialogTrigger>
      <DialogContent title="Invite a team member" description="They receive an email to set their password.">
        <div className="space-y-4">
          <Field label="Full name" htmlFor="iv-n"><Input id="iv-n" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></Field>
          <Field label="Email" htmlFor="iv-e"><Input id="iv-e" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Roles"><RolePicker roles={roles} value={sel} onChange={setSel} /></Field>
          <div className="flex justify-end"><Button onClick={submit} loading={busy} disabled={!f.fullName || !f.email || !sel.length}>Send invite</Button></div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EditRoles({ user, roles, onDone }: { user: Row; roles: string[]; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(user.roles.map((r) => r.key));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="sm">Roles</Button></DialogTrigger>
      <DialogContent title={`Roles for ${user.fullName}`}>
        <RolePicker roles={roles} value={sel} onChange={setSel} />
        <div className="mt-4 flex justify-end"><Button disabled={!sel.length} onClick={() => withToast(async () => { await apiPut(`/admin/users/${user.publicId}/roles`, { roles: sel }); setOpen(false); onDone(); }, 'Roles updated')}>Save</Button></div>
      </DialogContent>
    </Dialog>
  );
}

