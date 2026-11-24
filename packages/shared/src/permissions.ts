/**
 * Central permission catalogue. Backend guards enforce these; the frontend only
 * uses them to decide what to render. Keys follow `<module>.<action>[.own]`.
 * `.own` permissions grant access scoped to records the actor owns.
 */
export const PERMISSIONS = {
  // platform
  'dashboard.view': 'View admin dashboard & analytics',
  'user.read': 'View staff and portal users',
  'user.manage': 'Create, suspend and edit users',
  'role.manage': 'Assign roles and edit role permissions',
  'settings.read': 'View organization & system settings',
  'settings.manage': 'Change organization & system settings',
  'integration.manage': 'Configure external integrations',
  'audit.read': 'View audit logs',
  // website
  'cms.read': 'View CMS pages, sections, FAQs, menus',
  'cms.manage': 'Edit CMS pages, sections, FAQs, menus, industries',
  'media.read': 'View media library',
  'media.manage': 'Upload and delete media',
  'seo.manage': 'Manage redirects and SEO settings',
  'location.read': 'View location pages',
  'location.write': 'Create and edit location pages (drafts)',
  'location.publish': 'Publish, unpublish and archive location pages',
  'service.read': 'View services & pricing',
  'service.manage': 'Edit services & pricing',
  'blog.read': 'View blog posts',
  'blog.write': 'Write and edit blog drafts',
  'blog.publish': 'Publish blog posts',
  'portfolio.manage': 'Manage portfolio, case studies, testimonials',
  // CRM & delivery
  'lead.read': 'View leads',
  'lead.manage': 'Edit, assign and convert leads',
  'client.read': 'View clients',
  'client.manage': 'Create and edit clients and client services',
  'project.read': 'View all projects',
  'project.manage': 'Create and edit projects, milestones, tasks, members',
  'report.read': 'View all reports',
  'report.manage': 'Create and publish reports',
  'file.read': 'View all private files',
  'file.manage': 'Upload/delete files on any project',
  'freelancer.read': 'View freelancer profiles',
  'freelancer.manage': 'Approve, reject and suspend freelancers',
  'job.read': 'View jobs (admin)',
  'job.manage': 'Create and edit jobs',
  'application.read': 'View job applications',
  'application.manage': 'Shortlist, reject and select applicants',
  'assignment.read': 'View all freelancer assignments',
  'assignment.manage': 'Create assignments, contracts, review submissions',
  // finance
  'invoice.read': 'View all invoices',
  'invoice.manage': 'Create, issue and void invoices',
  'payment.read': 'View payments, refunds, transactions, webhooks',
  'payment.manage': 'Record manual payments and issue refunds',
  'payout.read': 'View freelancer payouts',
  'payout.manage': 'Create payouts',
  'payout.approve': 'Approve payouts and mark them paid',
  // support
  'ticket.read': 'View all support tickets',
  'ticket.manage': 'Reply to, assign and close tickets',
  // portal (own-scoped)
  'client.portal': 'Access the client portal',
  'project.read.own': 'View own projects',
  'report.read.own': 'View own reports',
  'invoice.read.own': 'View own invoices',
  'payment.pay.own': 'Pay own invoices',
  'file.own': 'Upload/download files on own projects or assignments',
  'ticket.own': 'Create and reply to own tickets',
  'freelancer.portal': 'Access the freelancer portal',
  'job.apply': 'Apply to open jobs',
  'assignment.own': 'Work on own assignments',
  'payout.read.own': 'View own payouts',
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];

export const ROLES = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN: 'Admin',
  MANAGER: 'Manager',
  SEO_MANAGER: 'SEO Manager',
  CONTENT_MANAGER: 'Content Manager',
  FREELANCER: 'Freelancer',
  CLIENT: 'Client',
} as const;
export type RoleKey = keyof typeof ROLES;
export const STAFF_ROLES: RoleKey[] = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SEO_MANAGER', 'CONTENT_MANAGER'];

const PORTAL_ONLY: PermissionKey[] = [
  'client.portal',
  'project.read.own',
  'report.read.own',
  'invoice.read.own',
  'payment.pay.own',
  'freelancer.portal',
  'job.apply',
  'assignment.own',
  'payout.read.own',
];

export const ROLE_PERMISSIONS: Record<RoleKey, PermissionKey[]> = {
  SUPER_ADMIN: ALL_PERMISSIONS.filter((p) => !PORTAL_ONLY.includes(p)),
  ADMIN: ALL_PERMISSIONS.filter((p) => !PORTAL_ONLY.includes(p) && p !== 'role.manage'),
  MANAGER: [
    'dashboard.view', 'user.read', 'cms.read', 'media.read', 'location.read', 'service.read', 'blog.read',
    'lead.read', 'lead.manage', 'client.read', 'client.manage', 'project.read', 'project.manage',
    'report.read', 'report.manage', 'file.read', 'file.manage', 'freelancer.read', 'freelancer.manage',
    'job.read', 'job.manage', 'application.read', 'application.manage', 'assignment.read', 'assignment.manage',
    'invoice.read', 'invoice.manage', 'payment.read', 'payout.read', 'payout.manage', 'ticket.read',
    'ticket.manage', 'ticket.own',
  ],
  SEO_MANAGER: [
    'dashboard.view', 'cms.read', 'cms.manage', 'media.read', 'media.manage', 'seo.manage', 'location.read',
    'location.write', 'location.publish', 'service.read', 'service.manage', 'blog.read', 'blog.write',
    'blog.publish', 'portfolio.manage', 'lead.read', 'project.read', 'report.read', 'report.manage',
    'file.read', 'ticket.own',
  ],
  CONTENT_MANAGER: [
    'dashboard.view', 'cms.read', 'cms.manage', 'media.read', 'media.manage', 'location.read',
    'location.write', 'service.read', 'blog.read', 'blog.write', 'portfolio.manage', 'ticket.own',
  ],
  FREELANCER: ['freelancer.portal', 'job.apply', 'assignment.own', 'payout.read.own', 'file.own', 'ticket.own'],
  CLIENT: [
    'client.portal', 'project.read.own', 'report.read.own', 'invoice.read.own', 'payment.pay.own',
    'file.own', 'ticket.own',
  ],
};

export function hasPermission(perms: readonly string[], ...required: PermissionKey[]): boolean {
  return required.some((r) => perms.includes(r));
}
