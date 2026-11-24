import type { Prisma } from '@tsr/db';
import { Actor, can } from './actor';

/**
 * Row-level access scopes. Every portal-facing query composes these filters so
 * a client can only ever see their own client's records and a freelancer only
 * their own assignments. Unknown actor types get an impossible filter.
 */
const NOTHING = { id: -1 } as const;

export function projectScope(actor: Actor): Prisma.ProjectWhereInput {
  if (can(actor, 'project.read')) return { organizationId: actor.orgId, deletedAt: null };
  if (actor.userType === 'CLIENT' && can(actor, 'project.read.own')) {
    return { clientId: { in: actor.clientIds.length ? actor.clientIds : [-1] }, deletedAt: null };
  }
  if (actor.userType === 'FREELANCER' && actor.freelancerId) {
    return {
      deletedAt: null,
      OR: [{ members: { some: { userId: actor.userId } } }, { assignments: { some: { freelancerId: actor.freelancerId, status: { not: 'CANCELLED' } } } }],
    };
  }
  return NOTHING;
}

export function invoiceScope(actor: Actor): Prisma.InvoiceWhereInput {
  if (can(actor, 'invoice.read')) return { organizationId: actor.orgId };
  if (actor.userType === 'CLIENT' && can(actor, 'invoice.read.own')) {
    // Clients never see drafts
    return { clientId: { in: actor.clientIds.length ? actor.clientIds : [-1] }, status: { not: 'DRAFT' } };
  }
  return NOTHING;
}

export function reportScope(actor: Actor): Prisma.ReportWhereInput {
  if (can(actor, 'report.read')) return {};
  if (actor.userType === 'CLIENT' && can(actor, 'report.read.own')) {
    return { clientId: { in: actor.clientIds.length ? actor.clientIds : [-1] }, status: 'PUBLISHED' };
  }
  return NOTHING;
}

export function ticketScope(actor: Actor): Prisma.SupportTicketWhereInput {
  if (can(actor, 'ticket.read')) return { organizationId: actor.orgId };
  return { requesterId: actor.userId };
}

export function assignmentScope(actor: Actor): Prisma.FreelancerAssignmentWhereInput {
  if (can(actor, 'assignment.read')) return { organizationId: actor.orgId };
  if (actor.userType === 'FREELANCER' && actor.freelancerId) return { freelancerId: actor.freelancerId };
  return NOTHING;
}

export function payoutScope(actor: Actor): Prisma.FreelancerPayoutWhereInput {
  if (can(actor, 'payout.read')) return { organizationId: actor.orgId };
  if (actor.userType === 'FREELANCER' && actor.freelancerId && can(actor, 'payout.read.own')) return { freelancerId: actor.freelancerId };
  return NOTHING;
}
