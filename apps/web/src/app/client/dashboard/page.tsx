'use client';

import { FileBarChart, FolderKanban, LifeBuoy, Mail, Receipt } from 'lucide-react';
import Link from 'next/link';
import { useCan, useSession } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ErrorBlock, LoadingBlock, MoneyList, PageHeader, Progress, StatCard } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney, humanize, initials } from '@/lib/utils';

interface Overview {
  clients: { publicId: string; companyName: string; status: string; accountManager: { fullName: string; email: string; phone: string | null } | null; services: { publicId: string; status: string; billingPeriod: string; agreedPrice: string; currencyCode: string; startDate: string | null; service: { name: string; slug: string } }[] }[];
  projects: { publicId: string; name: string; code: string; status: string; progress: number; dueDate: string | null; manager: { fullName: string } | null }[];
  invoices: { publicId: string; invoiceNumber: string | null; status: string; total: string; balanceDue: string; currencyCode: string; dueDate: string | null }[];
  reports: { publicId: string; title: string; type: string; publishedAt: string }[];
  openTickets: number;
  unreadNotifications: number;
  outstanding: { currency: string; amount: string }[];
}

export default function ClientDashboard() {
  const user = useSession();
  const can = useCan();
  const { data, error, loading } = useApi<Overview>(can('client.portal') ? '/portal/client/overview' : null);
  if (!can('client.portal')) return <EmptyState title="Verify your email to continue" description="Check your inbox for the verification link. You can resend it from the banner above." />;
  if (error) return <ErrorBlock message={error.message} />;
  if (loading || !data) return <LoadingBlock />;
  const client = data.clients[0];
  const active = data.projects.filter((p) => !['COMPLETED', 'CANCELLED'].includes(p.status));
  return (
    <>
      <PageHeader title={`Welcome, ${user.fullName.split(' ')[0]}`} description={client ? `${client.companyName} · ${humanize(client.status)}` : undefined} actions={<Button asChild variant="outline"><Link href="/client/support"><LifeBuoy />Get help</Link></Button>} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active projects" value={active.length} icon={FolderKanban} />
        <StatCard label="Outstanding balance" value={<MoneyList items={data.outstanding} empty="Nothing due" />} icon={Receipt} tone="amber" />
        <StatCard label="Reports" value={data.reports.length} icon={FileBarChart} tone="indigo" hint="Recently published" />
        <StatCard label="Open tickets" value={data.openTickets} icon={LifeBuoy} tone="green" />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Your projects</CardTitle><Link href="/client/projects" className="text-sm text-primary-strong hover:underline">All projects</Link></CardHeader>
          <CardContent>
            {data.projects.length ? (
              <ul className="divide-y divide-border">
                {data.projects.map((p) => (
                  <li key={p.publicId}>
                    <Link href={`/client/projects/${p.publicId}`} className="grid gap-2 py-4 sm:grid-cols-[1fr_9rem_6rem] sm:items-center">
                      <span><span className="block font-medium">{p.name}</span><span className="text-xs text-muted-foreground">{p.code}{p.dueDate ? ` · due ${formatDate(p.dueDate)}` : ''}</span></span>
                      <Progress value={p.progress} />
                      <StatusBadge status={p.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <EmptyState title="No projects yet" description="Your account manager will set up your first project once services are confirmed." />}
          </CardContent>
        </Card>
        <div className="space-y-6">
          {client?.accountManager && (
            <Card>
              <CardHeader><CardTitle>Your account manager</CardTitle></CardHeader>
              <CardContent className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-full bg-primary/15 font-bold text-primary-strong">{initials(client.accountManager.fullName)}</span>
                <div className="min-w-0"><p className="font-medium">{client.accountManager.fullName}</p><a href={`mailto:${client.accountManager.email}`} className="flex items-center gap-1 truncate text-sm text-primary-strong hover:underline"><Mail className="size-3.5" />{client.accountManager.email}</a></div>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader><CardTitle>Purchased services</CardTitle></CardHeader>
            <CardContent>
              {client?.services.length ? (
                <ul className="space-y-3">{client.services.map((s) => <li key={s.publicId} className="flex items-start justify-between gap-2 text-sm"><span><span className="block font-medium">{s.service.name}</span><span className="text-xs text-muted-foreground">{formatMoney(s.agreedPrice, s.currencyCode)} · {humanize(s.billingPeriod)}</span></span><StatusBadge status={s.status} /></li>)}</ul>
              ) : <p className="text-sm text-muted-foreground">No services yet. <Link href="/services" className="text-primary-strong underline">Explore services</Link></p>}
            </CardContent>
          </Card>
        </div>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Recent invoices</CardTitle><Link href="/client/invoices" className="text-sm text-primary-strong hover:underline">All invoices</Link></CardHeader>
          <CardContent>{data.invoices.length ? <ul className="divide-y divide-border">{data.invoices.map((i) => <li key={i.publicId}><Link href={`/client/invoices/${i.publicId}`} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="font-medium">{i.invoiceNumber}</span><span>{formatMoney(i.total, i.currencyCode)}</span><StatusBadge status={i.status} /></Link></li>)}</ul> : <EmptyState title="No invoices" />}</CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Latest reports</CardTitle><Link href="/client/reports" className="text-sm text-primary-strong hover:underline">All reports</Link></CardHeader>
          <CardContent>{data.reports.length ? <ul className="divide-y divide-border">{data.reports.map((r) => <li key={r.publicId}><Link href={`/client/reports/${r.publicId}`} className="flex items-center justify-between gap-3 py-3 text-sm"><span className="font-medium">{r.title}</span><span className="text-xs text-muted-foreground">{humanize(r.type)} · {formatDate(r.publishedAt)}</span></Link></li>)}</ul> : <EmptyState title="No reports yet" />}</CardContent>
        </Card>
      </div>
    </>
  );
}
