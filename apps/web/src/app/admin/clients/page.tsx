'use client';

import { CLIENT_STATUSES } from '@tsr/shared';
import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { DataTable } from '@/components/dashboard/data-table';
import { FormDialog, opts } from '@/components/dashboard/form-dialog';
import { CURRENCY_OPTIONS, useStaffOptions } from '@/components/dashboard/lookups';
import { useCan } from '@/components/dashboard/session';
import { PageHeader } from '@/components/dashboard/widgets';
import { StatusBadge } from '@/components/ui/card';
import { apiPost } from '@/lib/api-client';
import { formatDate, humanize } from '@/lib/utils';

type Row = { publicId: string; companyName: string; email: string; city: string | null; countryCode: string; status: string; createdAt: string; accountManager: { fullName: string } | null; _count: { projects: number; invoices: number }; [k: string]: unknown };

export default function ClientsPage() {
  const router = useRouter();
  const can = useCan();
  const staff = useStaffOptions();
  return (
    <>
      <PageHeader title="Clients" actions={can('client.manage') && (
        <FormDialog trigger={<><Plus />New client</>} title="New client" wide initial={{ countryCode: 'IN', currencyCode: 'INR' }} fields={[
          { name: 'companyName', label: 'Company name', required: true }, { name: 'email', label: 'Billing email', type: 'email', required: true }, { name: 'phone', label: 'Phone' }, { name: 'website', label: 'Website' },
          { name: 'countryCode', label: 'Country code', hint: 'IN, AE, GB, US…' }, { name: 'currencyCode', label: 'Currency', type: 'select', options: CURRENCY_OPTIONS }, { name: 'gstin', label: 'GSTIN (India)' }, { name: 'accountManagerId', label: 'Account manager', type: 'select', options: staff },
        ]} onSubmit={async (v) => { const c = await apiPost<{ publicId: string }>('/admin/clients', v); router.push(`/admin/clients/${c.publicId}`); }} />
      )} />
      <DataTable<Row>
        endpoint="/admin/clients"
        defaultSort="createdAt"
        rowHref={(r) => `/admin/clients/${r.publicId}`}
        filters={[{ key: 'status', label: 'Status', options: opts(CLIENT_STATUSES, humanize) }]}
        columns={[
          { key: 'companyName', header: 'Company', sortable: true, render: (r) => <span><span className="block font-medium">{r.companyName}</span><span className="text-xs text-muted-foreground">{r.email}</span></span> },
          { key: 'city', header: 'Location', hideOnMobile: true, render: (r) => [r.city, r.countryCode].filter(Boolean).join(', ') },
          { key: 'accountManager', header: 'Manager', hideOnMobile: true, render: (r) => r.accountManager?.fullName ?? '—' },
          { key: 'projects', header: 'Projects', render: (r) => r._count.projects },
          { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
          { key: 'createdAt', header: 'Since', sortable: true, hideOnMobile: true, render: (r) => formatDate(r.createdAt) },
        ]}
      />
    </>
  );
}
