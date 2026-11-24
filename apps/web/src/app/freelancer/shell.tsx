'use client';

import type { SessionUser } from '@tsr/shared';
import { Bell, Briefcase, ClipboardList, HandCoins, LayoutDashboard, LifeBuoy, ListChecks, UserCircle } from 'lucide-react';
import { DashboardShell, type NavGroup } from '@/components/dashboard/shell';
import { VerifyBanner } from '@/components/dashboard/shared-pages';

const NAV: NavGroup[] = [
  { items: [{ href: '/freelancer/dashboard', label: 'Overview', icon: LayoutDashboard }, { href: '/freelancer/profile', label: 'My profile', icon: UserCircle }] },
  {
    label: 'Work',
    items: [
      { href: '/freelancer/jobs', label: 'Browse jobs', icon: Briefcase, perms: ['freelancer.portal'] },
      { href: '/freelancer/applications', label: 'Applications', icon: ClipboardList, perms: ['freelancer.portal'] },
      { href: '/freelancer/assignments', label: 'Assignments', icon: ListChecks, perms: ['assignment.own'] },
      { href: '/freelancer/payouts', label: 'Payments', icon: HandCoins, perms: ['payout.read.own'] },
    ],
  },
  { label: 'Account', items: [{ href: '/freelancer/support', label: 'Support', icon: LifeBuoy, perms: ['ticket.own'] }, { href: '/freelancer/notifications', label: 'Notifications', icon: Bell }] },
];

export function FreelancerShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  return (
    <DashboardShell user={user} nav={NAV} base="/freelancer" profileHref="/freelancer/profile" notificationsHref="/freelancer/notifications" banner={!user.emailVerified ? <div className="px-6 pt-4"><VerifyBanner /></div> : undefined}>
      {children}
    </DashboardShell>
  );
}
