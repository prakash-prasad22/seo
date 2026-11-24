'use client';

import type { SessionUser } from '@tsr/shared';
import {
  BadgeIndianRupee, Bell, BookOpen, Briefcase, Building2, ClipboardList, CreditCard, FileBarChart, FileText, FolderKanban, Globe, HandCoins, HelpCircle, Image, Inbox,
  KeyRound, LayoutDashboard, LifeBuoy, ListChecks, Mail, MapPin, MessageSquareQuote, Receipt, ScrollText, Settings, Shuffle, Sparkles, Tag, Trophy, UserCheck, Users, Webhook, Wrench,
} from 'lucide-react';
import { DashboardShell, type NavGroup } from '@/components/dashboard/shell';
import { VerifyBanner } from '@/components/dashboard/shared-pages';

const NAV: NavGroup[] = [
  { items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true, perms: ['dashboard.view'] }] },
  {
    label: 'Website',
    items: [
      { href: '/admin/content/pages', label: 'Pages & homepage', icon: FileText, perms: ['cms.read'] },
      { href: '/admin/content/services', label: 'Services', icon: Sparkles, perms: ['service.read'] },
      { href: '/admin/content/pricing-plans', label: 'Pricing', icon: Tag, perms: ['service.read'] },
      { href: '/admin/content/blog-posts', label: 'Blog', icon: BookOpen, perms: ['blog.read'] },
      { href: '/admin/content/portfolio', label: 'Portfolio', icon: Image, perms: ['portfolio.manage'] },
      { href: '/admin/content/case-studies', label: 'Case studies', icon: Trophy, perms: ['portfolio.manage'] },
      { href: '/admin/content/testimonials', label: 'Testimonials', icon: MessageSquareQuote, perms: ['portfolio.manage'] },
      { href: '/admin/content/faqs', label: 'FAQs', icon: HelpCircle, perms: ['cms.read'] },
      { href: '/admin/media', label: 'Media library', icon: Image, perms: ['media.read'] },
    ],
  },
  {
    label: 'SEO',
    items: [
      { href: '/admin/locations', label: 'Location pages', icon: MapPin, perms: ['location.read'] },
      { href: '/admin/content/redirects', label: 'Redirects', icon: Shuffle, perms: ['seo.manage'] },
      { href: '/admin/content/cities', label: 'Geography', icon: Globe, perms: ['location.read'] },
    ],
  },
  {
    label: 'CRM',
    items: [
      { href: '/admin/leads', label: 'Leads', icon: Inbox, perms: ['lead.read'] },
      { href: '/admin/clients', label: 'Clients', icon: Building2, perms: ['client.read'] },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { href: '/admin/projects', label: 'Projects', icon: FolderKanban, perms: ['project.read'] },
      { href: '/admin/reports', label: 'Reports', icon: FileBarChart, perms: ['report.read'] },
    ],
  },
  {
    label: 'Freelancers',
    items: [
      { href: '/admin/freelancers', label: 'Freelancers', icon: UserCheck, perms: ['freelancer.read'] },
      { href: '/admin/jobs', label: 'Jobs', icon: Briefcase, perms: ['job.read'] },
      { href: '/admin/applications', label: 'Applications', icon: ClipboardList, perms: ['application.read'] },
      { href: '/admin/assignments', label: 'Assignments', icon: ListChecks, perms: ['assignment.read'] },
    ],
  },
  {
    label: 'Finance',
    items: [
      { href: '/admin/invoices', label: 'Invoices', icon: Receipt, perms: ['invoice.read'] },
      { href: '/admin/payments', label: 'Payments', icon: CreditCard, perms: ['payment.read'] },
      { href: '/admin/payouts', label: 'Freelancer payouts', icon: HandCoins, perms: ['payout.read'] },
      { href: '/admin/transactions', label: 'Ledger', icon: BadgeIndianRupee, perms: ['payment.read'] },
      { href: '/admin/webhooks', label: 'Webhook events', icon: Webhook, perms: ['payment.read'] },
    ],
  },
  {
    label: 'Support',
    items: [
      { href: '/admin/tickets', label: 'Tickets', icon: LifeBuoy, perms: ['ticket.read'] },
      { href: '/admin/notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    label: 'System',
    items: [
      { href: '/admin/users', label: 'Users', icon: Users, perms: ['user.read'] },
      { href: '/admin/roles', label: 'Roles & permissions', icon: KeyRound, perms: ['user.read'] },
      { href: '/admin/settings', label: 'Settings', icon: Settings, perms: ['settings.read'] },
      { href: '/admin/content/tax-rates', label: 'Tax rates', icon: Wrench, perms: ['invoice.read'] },
      { href: '/admin/email-logs', label: 'Email logs', icon: Mail, perms: ['settings.read'] },
      { href: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText, perms: ['audit.read'] },
    ],
  },
];

export function AdminShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  return (
    <DashboardShell user={user} nav={NAV} base="/admin" defaultDark profileHref="/admin/profile" notificationsHref="/admin/notifications" banner={!user.emailVerified ? <div className="px-6 pt-4"><VerifyBanner /></div> : undefined}>
      {children}
    </DashboardShell>
  );
}
