'use client';

import { BILLING_PERIODS, CLIENT_STATUSES } from '@tsr/shared';
import { FolderPlus, Plus, Receipt, Trash2, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormDialog, opts } from '@/components/dashboard/form-dialog';
import { CURRENCY_OPTIONS, useStaffOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, KeyValues, LoadingBlock, PageHeader, Progress, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { Select } from '@/components/ui/form';
import { apiDelete, apiPatch, apiPost } from '@/lib/api-client';
import { formatDate, formatMoney, humanize } from '@/lib/utils';

interface ClientDetail {
  publicId: string; companyName: string; legalName: string | null; gstin: string | null; website: string | null; email: string; phone: string | null; addressLine1: string | null; city: string | null; state: string | null; stateCode: string | null; countryCode: string; postalCode: string | null; currencyCode: string; status: string; notes: string | null;
  accountManager: { publicId: string; fullName: string } | null;
  contacts: { id: number; fullName: string; email: string; phone: string | null; designation: string | null; isPrimary: boolean; user: { status: string; lastLoginAt: string | null } | null }[];
  services: { publicId: string; status: string; agreedPrice: string; currencyCode: string; billingPeriod: string; startDate: string | null; service: { name: string } }[];
  projects: { publicId: string; name: string; code: string; status: string; progress: number; dueDate: string | null }[];
  invoices: { publicId: string; invoiceNumber: string | null; status: string; total: string; balanceDue: string; currencyCode: string; dueDate: string | null }[];
}

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useCan();
  const staff = useStaffOptions();
  const services = useApi<Paged<{ id: number; name: string }>>('/admin/services', { pageSize: 100 });
  const { data: c, error, setData } = useApi<ClientDetail>(`/admin/clients/${id}`);
  if (error) return <ErrorBlock message={error.message} />;
  if (!c) return <LoadingBlock />;
  const manage = can('client.manage');
  const svcOptions = (services.data?.data ?? []).map((s) => ({ value: String(s.id), label: s.name }));

  return (
    <>
      <PageHeader
        title={c.companyName}
        description={<span className="flex items-center gap-2"><StatusBadge status={c.status} />{c.email}</span>}
        actions={manage && (
          <>
            <FormDialog trigger="Edit details" triggerVariant="outline" title="Edit client" wide initial={{ ...c, accountManagerId: c.accountManager?.publicId }} fields={[
              { name: 'companyName', label: 'Company name', required: true }, { name: 'legalName', label: 'Legal name' }, { name: 'email', label: 'Billing email', type: 'email', required: true }, { name: 'phone', label: 'Phone' },
              { name: 'website', label: 'Website' }, { name: 'gstin', label: 'GSTIN' }, { name: 'addressLine1', label: 'Address' }, { name: 'city', label: 'City' }, { name: 'state', label: 'State' }, { name: 'stateCode', label: 'GST state code', hint: 'e.g. 10 for Bihar' },
              { name: 'postalCode', label: 'Postal code' }, { name: 'countryCode', label: 'Country code' }, { name: 'currencyCode', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS },
              { name: 'status', label: 'Status', type: 'select', options: opts(CLIENT_STATUSES, humanize) }, { name: 'accountManagerId', label: 'Account manager', type: 'select', options: staff }, { name: 'notes', label: 'Internal notes', type: 'textarea', full: true },
            ]} onSubmit={async (v) => setData(await apiPatch<ClientDetail>(`/admin/clients/${id}`, v))} />
            <Button asChild variant="outline" size="sm"><Link href={`/admin/invoices/new?client=${c.publicId}`}><Receipt />New invoice</Link></Button>
            <ConfirmAction variant="danger" label="Archive" title="Archive this client?" description="Clients with open invoices cannot be archived." onConfirm={async () => { await apiDelete(`/admin/clients/${id}`); router.replace('/admin/clients'); }} />
          </>
        )}
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>Company</CardTitle></CardHeader>
          <CardContent><KeyValues items={[['Legal name', c.legalName], ['GSTIN', c.gstin], ['Website', c.website], ['Phone', c.phone], ['Address', [c.addressLine1, c.city, c.state, c.postalCode, c.countryCode].filter(Boolean).join(', ')], ['Currency', c.currencyCode], ['Account manager', c.accountManager?.fullName], ['Notes', c.notes]]} /></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Contacts</CardTitle>
            {manage && <FormDialog trigger={<UserPlus />} triggerVariant="ghost" triggerSize="icon" title="Add contact" fields={[{ name: 'fullName', label: 'Full name', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'phone', label: 'Phone' }, { name: 'designation', label: 'Designation' }, { name: 'isPrimary', label: 'Primary contact', type: 'checkbox' }, { name: 'createPortalUser', label: 'Invite to client portal', type: 'checkbox' }]} onSubmit={async (v) => setData(await apiPost<ClientDetail>(`/admin/clients/${id}/contacts`, v))} />}
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {c.contacts.map((ct) => (
                <li key={ct.id} className="flex items-start justify-between gap-2 text-sm">
                  <div className="min-w-0"><p className="font-medium">{ct.fullName} {ct.isPrimary && <span className="text-xs text-primary-strong">· primary</span>}</p><p className="truncate text-xs text-muted-foreground">{ct.email}{ct.designation ? ` · ${ct.designation}` : ''}</p><p className="text-xs text-muted-foreground">{ct.user ? `Portal: ${humanize(ct.user.status)}${ct.user.lastLoginAt ? ` · last login ${formatDate(ct.user.lastLoginAt)}` : ''}` : 'No portal access'}</p></div>
                  {manage && <Button variant="ghost" size="icon" aria-label="Remove contact" onClick={() => withToast(async () => setData(await apiDelete<ClientDetail>(`/admin/clients/${id}/contacts/${ct.id}`)), 'Contact removed')}><Trash2 className="text-danger" /></Button>}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader className="flex-row items-center justify-between"><CardTitle>Purchased services</CardTitle>
          {manage && <FormDialog trigger={<><Plus />Add service</>} triggerVariant="outline" title="Add service to client" initial={{ currencyCode: c.currencyCode, billingPeriod: 'MONTHLY' }} fields={[{ name: 'serviceId', label: 'Service', type: 'select', options: svcOptions, required: true }, { name: 'agreedPrice', label: 'Agreed price', type: 'money', required: true }, { name: 'currencyCode', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS, required: true }, { name: 'billingPeriod', label: 'Billing period', type: 'select', options: opts(BILLING_PERIODS, humanize) }, { name: 'startDate', label: 'Start date', type: 'date' }, { name: 'notes', label: 'Scope notes', type: 'textarea' }]} onSubmit={async (v) => setData(await apiPost<ClientDetail>(`/admin/clients/${id}/services`, { ...v, serviceId: Number(v.serviceId) }))} />}
        </CardHeader>
        <CardContent>
          {c.services.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs uppercase text-muted-foreground"><tr><th className="py-2">Service</th><th>Price</th><th>Billing</th><th>Start</th><th>Status</th></tr></thead><tbody>
              {c.services.map((s) => (
                <tr key={s.publicId} className="border-t border-border">
                  <td className="py-2.5 font-medium">{s.service.name}</td><td>{formatMoney(s.agreedPrice, s.currencyCode)}</td><td>{humanize(s.billingPeriod)}</td><td>{formatDate(s.startDate)}</td>
                  <td>{manage ? <Select className="h-8 w-48" value={s.status} onChange={(e) => withToast(async () => setData(await apiPatch<ClientDetail>(`/admin/client-services/${s.publicId}`, { status: e.target.value })), e.target.value === 'ACTIVE' ? 'Service confirmed' : 'Updated')} aria-label="Service status">{['PENDING_CONFIRMATION', 'ACTIVE', 'PAUSED', 'CANCELLED', 'COMPLETED'].map((x) => <option key={x} value={x}>{humanize(x)}</option>)}</Select> : <StatusBadge status={s.status} />}</td>
                </tr>
              ))}
            </tbody></table></div>
          ) : <EmptyState title="No services yet" description="Add a service, then confirm it to move into project delivery." />}
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Projects</CardTitle>{can('project.manage') && <Button asChild variant="outline" size="sm"><Link href={`/admin/projects?newFor=${c.publicId}`}><FolderPlus />New project</Link></Button>}</CardHeader>
          <CardContent>
            {c.projects.length ? <ul className="divide-y divide-border">{c.projects.map((p) => <li key={p.publicId}><Link href={`/admin/projects/${p.publicId}`} className="grid grid-cols-[1fr_auto_7rem] items-center gap-3 py-3 text-sm"><span className="truncate font-medium">{p.name} <span className="text-xs text-muted-foreground">{p.code}</span></span><StatusBadge status={p.status} /><Progress value={p.progress} /></Link></li>)}</ul> : <EmptyState title="No projects" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Invoices</CardTitle></CardHeader>
          <CardContent>
            {c.invoices.length ? <ul className="divide-y divide-border">{c.invoices.map((i) => <li key={i.publicId}><Link href={`/admin/invoices/${i.publicId}`} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="font-medium">{i.invoiceNumber ?? 'Draft'}</span><span>{formatMoney(i.total, i.currencyCode)}</span><StatusBadge status={i.status} /></Link></li>)}</ul> : <EmptyState title="No invoices" />}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
