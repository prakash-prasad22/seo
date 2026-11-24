'use client';

import { LEAD_STATUSES, PRIORITIES } from '@tsr/shared';
import { Building2, Mail, MessageSquarePlus, Phone, PhoneCall } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { FormDialog, opts } from '@/components/dashboard/form-dialog';
import { CURRENCY_OPTIONS, useStaffOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { Select, Textarea } from '@/components/ui/form';
import { apiDelete, apiPatch, apiPost } from '@/lib/api-client';
import { formatDateTime, humanize, timeAgo } from '@/lib/utils';

interface LeadDetail {
  publicId: string; fullName: string; email: string; phone: string | null; company: string | null; website: string | null; country: string | null; city: string | null; serviceInterest: string | null; budget: string | null; message: string | null;
  status: string; priority: string; createdAt: string; landingPage: string | null; utmSource: string | null; utmMedium: string | null; utmCampaign: string | null;
  source: { name: string } | null; assignedTo: { publicId: string; fullName: string } | null; convertedClient: { publicId: string; companyName: string } | null;
  activities: { id: number; type: string; description: string; createdAt: string }[];
  notes: { id: number; content: string; createdAt: string; author: { fullName: string } }[];
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useCan();
  const staff = useStaffOptions();
  const { data: lead, error, setData } = useApi<LeadDetail>(`/admin/leads/${id}`);
  const [note, setNote] = useState('');
  if (error) return <ErrorBlock message={error.message} />;
  if (!lead) return <LoadingBlock />;
  const manage = can('lead.manage');
  const update = (body: Record<string, unknown>) => withToast(async () => setData(await apiPatch<LeadDetail>(`/admin/leads/${id}`, body)), 'Lead updated');

  return (
    <>
      <PageHeader
        title={lead.fullName}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={lead.status} /><StatusBadge status={lead.priority} />Received {formatDateTime(lead.createdAt)} via {lead.source?.name ?? 'unknown'}</span>}
        actions={
          <>
            {lead.convertedClient ? (
              <Button asChild variant="outline"><Link href={`/admin/clients/${lead.convertedClient.publicId}`}><Building2 />{lead.convertedClient.companyName}</Link></Button>
            ) : manage && can('client.manage') && (
              <FormDialog trigger="Convert to client" title="Convert lead to client" description="Creates the client record and (optionally) invites the contact to the client portal." initial={{ companyName: lead.company ?? lead.fullName, countryCode: 'IN', currencyCode: 'INR', createPortalUser: true }} fields={[
                { name: 'companyName', label: 'Company name', required: true }, { name: 'countryCode', label: 'Country code', hint: 'ISO 2-letter, e.g. IN, AE, GB' }, { name: 'currencyCode', label: 'Billing currency', type: 'select', options: CURRENCY_OPTIONS },
                { name: 'accountManagerId', label: 'Account manager', type: 'select', options: staff }, { name: 'createPortalUser', label: 'Invite contact to the client portal', type: 'checkbox' },
              ]} onSubmit={async (v) => { const r = await apiPost<{ clientId: string }>(`/admin/leads/${id}/convert`, v); router.push(`/admin/clients/${r.clientId}`); }} submitLabel="Convert" />
            )}
            {manage && <ConfirmAction variant="danger" label="Delete" title="Delete this lead?" onConfirm={async () => { await apiDelete(`/admin/leads/${id}`); router.replace('/admin/leads'); }} />}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Enquiry</CardTitle></CardHeader>
            <CardContent className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm"><a href={`mailto:${lead.email}`}><Mail />{lead.email}</a></Button>
                {lead.phone && <Button asChild variant="outline" size="sm"><a href={`tel:${lead.phone}`}><Phone />{lead.phone}</a></Button>}
              </div>
              <KeyValues items={[['Company', lead.company], ['Website', lead.website], ['Service interest', lead.serviceInterest], ['Budget', lead.budget], ['Location', [lead.city, lead.country].filter(Boolean).join(', ') || null], ['Landing page', lead.landingPage], ['UTM', [lead.utmSource, lead.utmMedium, lead.utmCampaign].filter(Boolean).join(' / ') || null]]} />
              {lead.message && <p className="whitespace-pre-wrap rounded-lg bg-muted p-4 text-sm leading-relaxed">{lead.message}</p>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {manage && (
                <div className="space-y-2">
                  <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an internal note…" aria-label="New note" />
                  <Button size="sm" disabled={!note.trim()} onClick={() => withToast(async () => { setData(await apiPost<LeadDetail>(`/admin/leads/${id}/notes`, { content: note })); setNote(''); }, 'Note added')}><MessageSquarePlus />Add note</Button>
                </div>
              )}
              <ul className="space-y-3">
                {lead.notes.map((n) => <li key={n.id} className="rounded-lg border border-border p-3 text-sm"><p className="whitespace-pre-wrap">{n.content}</p><p className="mt-1 text-xs text-muted-foreground">{n.author.fullName} · {timeAgo(n.createdAt)}</p></li>)}
              </ul>
            </CardContent>
          </Card>
        </div>
        <div className="space-y-6">
          {manage && (
            <Card>
              <CardHeader><CardTitle>Pipeline</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <label className="block text-xs font-semibold uppercase text-muted-foreground" htmlFor="lead-status">Status</label>
                <Select id="lead-status" value={lead.status} onChange={(e) => update({ status: e.target.value })}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select>
                <label className="block text-xs font-semibold uppercase text-muted-foreground" htmlFor="lead-priority">Priority</label>
                <Select id="lead-priority" value={lead.priority} onChange={(e) => update({ priority: e.target.value })}>{PRIORITIES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}</Select>
                <label className="block text-xs font-semibold uppercase text-muted-foreground" htmlFor="lead-owner">Owner</label>
                <Select id="lead-owner" value={lead.assignedTo?.publicId ?? ''} onChange={(e) => update({ assignedToId: e.target.value || null })}><option value="">Unassigned</option>{staff.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
                <FormDialog trigger={<><PhoneCall />Log activity</>} triggerVariant="outline" title="Log activity" fields={[{ name: 'type', label: 'Type', type: 'select', options: opts(['CALL', 'EMAIL', 'MEETING', 'NOTE'], humanize), required: true }, { name: 'description', label: 'Summary', type: 'textarea', required: true }]} onSubmit={async (v) => setData(await apiPost<LeadDetail>(`/admin/leads/${id}/activities`, v))} />
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Activity</CardTitle></CardHeader>
            <CardContent>
              <ol className="relative space-y-4 border-l border-border pl-5">
                {lead.activities.map((a) => (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-primary ring-4 ring-card" />
                    <p className="text-sm">{a.description}</p>
                    <p className="text-xs text-muted-foreground">{humanize(a.type)} · {timeAgo(a.createdAt)}</p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
