'use client';

import { Briefcase, CheckCircle2, ClipboardList, Clock, HandCoins } from 'lucide-react';
import Link from 'next/link';
import { useCan, useSession } from '@/components/dashboard/session';
import { useApi } from '@/components/dashboard/use-api';
import { ErrorBlock, LoadingBlock, MoneyList, PageHeader, StatCard } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, EmptyState, StatusBadge } from '@/components/ui/card';
import { formatDate, formatMoney } from '@/lib/utils';

interface Overview {
  profile: { approvalStatus: string; rejectionReason: string | null; headline: string | null };
  emailVerified: boolean;
  applications: Record<string, number>;
  activeAssignments: { publicId: string; title: string; status: string; dueDate: string | null; agreedAmount: string; currencyCode: string }[];
  completedAssignments: number;
  earnings: { currency: string; amount: string }[];
  pendingPayouts: { currency: string; amount: string }[];
}

const STATUS_COPY: Record<string, { title: string; text: string }> = {
  PENDING: { title: 'Your profile is under review', text: 'Complete your profile, upload your resume and portfolio — our team reviews new freelancers within a few business days.' },
  REJECTED: { title: 'Application not approved', text: 'Unfortunately we cannot approve your profile at this time.' },
  SUSPENDED: { title: 'Account suspended', text: 'Please contact support for more information.' },
};

export default function FreelancerDashboard() {
  const user = useSession();
  const can = useCan();
  const { data, error } = useApi<Overview>(can('freelancer.portal') ? '/portal/freelancer/overview' : null);
  if (!can('freelancer.portal')) return <EmptyState title="Verify your email to continue" description="Check your inbox for the verification link, then complete your profile." action={<Button asChild><Link href="/freelancer/profile">Go to profile</Link></Button>} />;
  if (error) return <ErrorBlock message={error.message} />;
  if (!data) return <LoadingBlock />;
  const notice = STATUS_COPY[data.profile.approvalStatus];
  const apps = Object.values(data.applications).reduce((s, n) => s + n, 0);
  return (
    <>
      <PageHeader title={`Hi, ${user.fullName.split(' ')[0]}`} description={data.profile.headline ?? undefined} actions={<Button asChild><Link href="/freelancer/jobs"><Briefcase />Browse jobs</Link></Button>} />
      {notice && (
        <Card className="mb-6 border-warning/40 bg-warning/5 p-5">
          <p className="font-semibold">{notice.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{notice.text}{data.profile.rejectionReason ? ` Reason: ${data.profile.rejectionReason}` : ''}</p>
          {data.profile.approvalStatus === 'PENDING' && <Button asChild size="sm" variant="outline" className="mt-3"><Link href="/freelancer/profile">Complete profile</Link></Button>}
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Applications" value={apps} icon={ClipboardList} hint={`${data.applications.SHORTLISTED ?? 0} shortlisted`} />
        <StatCard label="Active assignments" value={data.activeAssignments.length} icon={Clock} tone="indigo" />
        <StatCard label="Completed" value={data.completedAssignments} icon={CheckCircle2} tone="green" />
        <StatCard label="Earnings paid" value={<MoneyList items={data.earnings} empty="—" />} icon={HandCoins} tone="amber" hint={data.pendingPayouts.length ? <>Pending: <MoneyList items={data.pendingPayouts} /></> : undefined} />
      </div>
      <Card className="mt-6">
        <CardHeader className="flex-row items-center justify-between"><CardTitle>Active assignments</CardTitle><Link href="/freelancer/assignments" className="text-sm text-primary-strong hover:underline">All assignments</Link></CardHeader>
        <CardContent>
          {data.activeAssignments.length ? (
            <ul className="divide-y divide-border">
              {data.activeAssignments.map((a) => (
                <li key={a.publicId}><Link href={`/freelancer/assignments/${a.publicId}`} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span className="font-medium">{a.title}</span><span className="flex items-center gap-3 text-muted-foreground">{formatMoney(a.agreedAmount, a.currencyCode)} · due {formatDate(a.dueDate)}<StatusBadge status={a.status} /></span></Link></li>
              ))}
            </ul>
          ) : <EmptyState title="No active assignments" description="Apply to open jobs to get started." />}
        </CardContent>
      </Card>
    </>
  );
}
