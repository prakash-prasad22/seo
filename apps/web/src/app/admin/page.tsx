'use client';

import { Briefcase, Building2, CheckCircle2, CircleDollarSign, Clock, FolderKanban, Inbox, LifeBuoy, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { DonutChart, RevenueChart, TrendChart } from '@/components/dashboard/charts';
import { useCan } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ErrorBlock, MoneyList, PageHeader, Progress, StatCard } from '@/components/dashboard/widgets';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/form';
import { formatDate, timeAgo } from '@/lib/utils';

type Money = { currency: string; amount?: string | null; net?: string | null };
interface Dashboard {
  cards: {
    totalLeads: number; newLeads: number; totalClients: number; activeClients: number; activeProjects: number; completedProjects: number; completedInRange: number;
    totalFreelancers: number; pendingFreelancerApprovals: number; pendingJobApplications: number; openTickets: number; monthlyRevenue: Money[]; revenueInRange: Money[]; pendingPayments: (Money & { invoices: number })[];
  };
  charts: { leadsByDay: { day: string; count: number }[]; revenueByMonth: { month: string; currency: string; total: number }[]; projectsByStatus: { status: string; count: number }[]; leadsByStatus: { status: string; count: number }[]; leadsBySource: { source: string; count: number }[] };
  recentLeads: { publicId: string; fullName: string; serviceInterest: string | null; status: string; createdAt: string }[];
  upcomingDeadlines: { publicId: string; name: string; dueDate: string; progress: number; status: string; client: { companyName: string } }[];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

export default function AdminDashboard() {
  const can = useCan();
  const [preset, setPreset] = useState('30');
  const [custom, setCustom] = useState({ from: iso(new Date(Date.now() - 30 * 864e5)), to: iso(new Date()) });
  const range = useMemo(() => {
    if (preset === 'custom') return { from: new Date(custom.from).toISOString(), to: new Date(`${custom.to}T23:59:59Z`).toISOString() };
    const to = new Date();
    return { from: new Date(to.getTime() - Number(preset) * 864e5).toISOString(), to: to.toISOString() };
  }, [preset, custom]);
  const { data, loading, error } = useApi<Dashboard>(can('dashboard.view') ? '/admin/dashboard' : null, range);

  if (!can('dashboard.view')) return <EmptyState title="Welcome" description="Use the navigation to access your modules." />;
  if (error) return <ErrorBlock message={error.message} />;
  const c = data?.cards;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Live metrics from your database."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={preset} onChange={(e) => setPreset(e.target.value)} className="h-9 w-40" aria-label="Date range">
              <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="365">Last 12 months</option><option value="custom">Custom range</option>
            </Select>
            {preset === 'custom' && (
              <>
                <Input type="date" className="h-9 w-40" value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} aria-label="From" />
                <Input type="date" className="h-9 w-40" value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} aria-label="To" />
              </>
            )}
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard loading={loading} label="Total leads" value={c?.totalLeads} icon={Inbox} hint={c ? `${c.newLeads} new in period` : undefined} />
        <StatCard loading={loading} label="New leads" value={c?.newLeads} icon={UserPlus} tone="indigo" hint="Selected period" />
        <StatCard loading={loading} label="Total clients" value={c?.totalClients} icon={Building2} hint={c ? `${c.activeClients} active` : undefined} />
        <StatCard loading={loading} label="Active clients" value={c?.activeClients} icon={CheckCircle2} tone="green" />
        <StatCard loading={loading} label="Active projects" value={c?.activeProjects} icon={FolderKanban} tone="indigo" />
        <StatCard loading={loading} label="Completed projects" value={c?.completedProjects} icon={CheckCircle2} tone="green" hint={c ? `${c.completedInRange} in period` : undefined} />
        <StatCard loading={loading} label="Freelancers" value={c?.totalFreelancers} icon={Users} hint="Approved" />
        <StatCard loading={loading} label="Pending applications" value={c ? c.pendingFreelancerApprovals + c.pendingJobApplications : undefined} icon={Briefcase} tone="amber" hint={c ? `${c.pendingFreelancerApprovals} profiles · ${c.pendingJobApplications} job apps` : undefined} />
        <StatCard loading={loading} label="Revenue this month" value={<MoneyList items={c?.monthlyRevenue} empty="₹0" />} icon={CircleDollarSign} tone="green" hint="Net of refunds, per currency" />
        <StatCard loading={loading} label="Pending payments" value={<MoneyList items={c?.pendingPayments} empty="₹0" />} icon={Clock} tone="amber" hint={c ? `${c.pendingPayments.reduce((s, p) => s + p.invoices, 0)} open invoices` : undefined} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2"><CardHeader><CardTitle>Leads per day</CardTitle></CardHeader><CardContent><TrendChart data={data?.charts.leadsByDay ?? []} x="day" y="count" label="Leads" /></CardContent></Card>
        <Card><CardHeader><CardTitle>Leads by source</CardTitle></CardHeader><CardContent><DonutChart data={data?.charts.leadsBySource ?? []} nameKey="source" valueKey="count" /></CardContent></Card>
        <Card className="xl:col-span-2"><CardHeader><CardTitle>Revenue by month</CardTitle></CardHeader><CardContent><RevenueChart rows={data?.charts.revenueByMonth ?? []} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Projects by status</CardTitle></CardHeader><CardContent><DonutChart data={data?.charts.projectsByStatus ?? []} nameKey="status" valueKey="count" /></CardContent></Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Recent leads</CardTitle><Link href="/admin/leads" className="text-sm text-primary-strong hover:underline">View all</Link></CardHeader>
          <CardContent>
            {data?.recentLeads.length ? (
              <ul className="divide-y divide-border">
                {data.recentLeads.map((l) => (
                  <li key={l.publicId}><Link href={`/admin/leads/${l.publicId}`} className="flex items-center justify-between gap-3 py-3 hover:text-primary-strong"><span className="min-w-0"><span className="block truncate font-medium">{l.fullName}</span><span className="text-xs text-muted-foreground">{l.serviceInterest ?? 'General enquiry'} · {timeAgo(l.createdAt)}</span></span><StatusBadge status={l.status} /></Link></li>
                ))}
              </ul>
            ) : <EmptyState title="No leads yet" />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle>Upcoming deadlines</CardTitle><span className="flex items-center gap-1 text-sm text-muted-foreground"><LifeBuoy className="size-4" />{c?.openTickets ?? 0} open tickets</span></CardHeader>
          <CardContent>
            {data?.upcomingDeadlines.length ? (
              <ul className="divide-y divide-border">
                {data.upcomingDeadlines.map((p) => (
                  <li key={p.publicId}><Link href={`/admin/projects/${p.publicId}`} className="grid grid-cols-[1fr_7rem] items-center gap-3 py-3"><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="text-xs text-muted-foreground">{p.client.companyName} · due {formatDate(p.dueDate)}</span></span><Progress value={p.progress} /></Link></li>
                ))}
              </ul>
            ) : <EmptyState title="No dated projects" />}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
