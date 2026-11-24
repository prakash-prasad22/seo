'use client';

import type { SessionUser } from '@tsr/shared';
import { Bell, CreditCard, FileBarChart, FolderKanban, LayoutDashboard, LifeBuoy, Receipt, UserCog } from 'lucide-react';
import { DashboardShell, type NavGroup } from '@/components/dashboard/shell';
import { VerifyBanner } from '@/components/dashboard/shared-pages';

const NAV: NavGroup[] = [
  { items: [{ href: '/client/dashboard', label: 'Overview', icon: LayoutDashboard }] },
  {
    label: 'Work',
    items: [
      { href: '/client/projects', label: 'Projects', icon: FolderKanban, perms: ['project.read.own'] },
      { href: '/client/reports', label: 'Reports', icon: FileBarChart, perms: ['report.read.own'] },
    ],
  },
  {
    label: 'Billing',
    items: [
      { href: '/client/invoices', label: 'Invoices', icon: Receipt, perms: ['invoice.read.own'] },
      { href: '/client/payments', label: 'Payment history', icon: CreditCard, perms: ['invoice.read.own'] },
    ],
  },
  {
    label: 'Account',
    items: [
      { href: '/client/support', label: 'Support', icon: LifeBuoy, perms: ['ticket.own'] },
      { href: '/client/notifications', label: 'Notifications', icon: Bell },
      { href: '/client/profile', label: 'Profile & company', icon: UserCog },
    ],
  },
];

export function ClientShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  return (
    <DashboardShell user={user} nav={NAV} base="/client" profileHref="/client/profile" notificationsHref="/client/notifications" banner={!user.emailVerified ? <div className="px-6 pt-4"><VerifyBanner /></div> : undefined}>
      {children}
    </DashboardShell>
  );
}
