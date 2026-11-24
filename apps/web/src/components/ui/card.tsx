import * as React from 'react';
import { cn, humanize } from '@/lib/utils';

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-xl border border-border bg-card text-card-foreground shadow-sm', className)} {...p} />;
}
export function CardHeader({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...p} />;
}
export function CardTitle({ className, ...p }: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h3 className={cn('text-base font-semibold', className)} {...p} />;
}
export function CardContent({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 pt-0', className)} {...p} />;
}

const TONES: Record<string, string> = {
  green: 'bg-success/12 text-success border-success/25',
  amber: 'bg-warning/12 text-amber-600 dark:text-amber-400 border-warning/30',
  red: 'bg-danger/10 text-danger border-danger/25',
  cyan: 'bg-primary/12 text-primary-strong border-primary/30',
  indigo: 'bg-accent/12 text-accent border-accent/30',
  gray: 'bg-muted text-muted-foreground border-border',
};

const STATUS_TONE: Record<string, keyof typeof TONES> = {
  PUBLISHED: 'green', ACTIVE: 'green', PAID: 'green', COMPLETED: 'green', DONE: 'green', APPROVED: 'green', CAPTURED: 'green', PROCESSED: 'green', WON: 'green', SELECTED: 'green', ACCEPTED: 'green', RESOLVED: 'green', HEALTHY: 'green', SENT: 'green',
  DRAFT: 'gray', ARCHIVED: 'gray', CLOSED: 'gray', CANCELLED: 'gray', WITHDRAWN: 'gray', INACTIVE: 'gray', VOID: 'gray', IGNORED: 'gray', UNCONFIGURED: 'gray', EXPIRED: 'gray',
  IN_REVIEW: 'amber', PENDING: 'amber', PENDING_CONFIRMATION: 'amber', PARTIALLY_PAID: 'amber', CLIENT_REVIEW: 'amber', REVISION_REQUESTED: 'amber', WAITING_ON_CUSTOMER: 'amber', ON_HOLD: 'amber', SUBMITTED: 'amber', UNDER_REVIEW: 'amber', PARTIALLY_REFUNDED: 'amber', PROSPECT: 'amber', QUEUED: 'amber', DEGRADED: 'amber', ATTEMPTED: 'amber', SHORTLISTED: 'indigo',
  OVERDUE: 'red', FAILED: 'red', REJECTED: 'red', LOST: 'red', SPAM: 'red', SUSPENDED: 'red', DOWN: 'red', REFUNDED: 'red', DECLINED: 'red', URGENT: 'red', HIGH: 'amber',
  NEW: 'cyan', OPEN: 'cyan', IN_PROGRESS: 'cyan', ISSUED: 'cyan', ASSIGNED: 'cyan', PLANNING: 'indigo', CONTACTED: 'indigo', QUALIFIED: 'indigo', PROPOSAL_SENT: 'indigo', NEGOTIATION: 'indigo', TODO: 'gray', UNPUBLISHED: 'gray', RECEIVED: 'cyan', CREATED: 'cyan',
};

export function Badge({ children, tone, className }: { children: React.ReactNode; tone?: keyof typeof TONES; className?: string }) {
  return <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap', TONES[tone ?? 'gray'], className)}>{children}</span>;
}

export function StatusBadge({ status }: { status?: string | null }) {
  if (!status) return null;
  return <Badge tone={STATUS_TONE[status] ?? 'gray'}>{humanize(status)}</Badge>;
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-md bg-muted', className)} aria-hidden>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/10 to-transparent" />
    </div>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-6 py-12 text-center">
      {icon && <div className="mb-3 text-muted-foreground">{icon}</div>}
      <p className="font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PlaceholderNotice({ children }: { children?: React.ReactNode }) {
  return (
    <div role="note" className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
      {children ?? 'Placeholder content — this section will be replaced with verified business information before launch.'}
    </div>
  );
}
