'use client';

import { AlertTriangle, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Card, Skeleton } from '@/components/ui/card';
import { Field, Input, Textarea } from '@/components/ui/form';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/overlays';
import { errorMessage } from '@/lib/api-client';
import { cn, formatMoney } from '@/lib/utils';

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="truncate text-2xl font-extrabold tracking-tight">{title}</h1>
        {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint, tone = 'cyan', loading }: { label: string; value: React.ReactNode; icon: LucideIcon; hint?: React.ReactNode; tone?: 'cyan' | 'indigo' | 'green' | 'amber'; loading?: boolean }) {
  const tones = { cyan: 'bg-primary/12 text-primary-strong', indigo: 'bg-accent/12 text-accent', green: 'bg-success/12 text-success', amber: 'bg-warning/15 text-amber-600 dark:text-amber-400' };
  return (
    <Card className="p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
          <div className="mt-2 font-display text-2xl font-extrabold tabular-nums">{loading ? <Skeleton className="h-7 w-20" /> : value}</div>
          {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
        </div>
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tones[tone])}><Icon className="size-5" /></span>
      </div>
    </Card>
  );
}

export function MoneyList({ items, empty = '—' }: { items?: { currency: string; amount?: string | number | null; net?: string | number | null }[]; empty?: string }) {
  if (!items?.length) return <>{empty}</>;
  return (
    <span className="flex flex-col">
      {items.map((i) => <span key={i.currency}>{formatMoney(i.net ?? i.amount ?? 0, i.currency)}</span>)}
    </span>
  );
}

export function KeyValues({ items, className }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-3 sm:grid-cols-2', className)}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Confirmation dialog for consequential actions. Optional reason input and
 * typed confirmation (e.g. "CONFIRM") for bulk/destructive operations.
 */
export function ConfirmAction({ label, title, description, onConfirm, variant = 'outline', size = 'sm', reason, typeToConfirm, confirmLabel = 'Confirm', icon, disabled }: {
  label: React.ReactNode;
  title: string;
  description?: string;
  onConfirm: (reason: string) => Promise<unknown>;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  reason?: { label: string; required?: boolean; multiline?: boolean };
  typeToConfirm?: string;
  confirmLabel?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const blocked = (reason?.required && text.trim().length < 3) || (typeToConfirm && typed !== typeToConfirm);
  const run = async () => {
    setBusy(true);
    try {
      await onConfirm(text.trim());
      setOpen(false);
      setText('');
      setTyped('');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant={variant} size={size} disabled={disabled}>{icon}{label}</Button></DialogTrigger>
      <DialogContent title={title} description={description}>
        <div className="space-y-4">
          {variant === 'danger' && <p className="flex items-center gap-2 text-sm text-danger"><AlertTriangle className="size-4" />This action cannot be undone.</p>}
          {reason && (
            <Field label={reason.label} htmlFor="confirm-reason">
              {reason.multiline ? <Textarea id="confirm-reason" value={text} onChange={(e) => setText(e.target.value)} /> : <Input id="confirm-reason" value={text} onChange={(e) => setText(e.target.value)} />}
            </Field>
          )}
          {typeToConfirm && (
            <Field label={`Type ${typeToConfirm} to continue`} htmlFor="confirm-typed"><Input id="confirm-typed" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" /></Field>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant={variant === 'danger' ? 'danger' : 'primary'} onClick={run} loading={busy} disabled={!!blocked}>{confirmLabel}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Run an async action with toast feedback. */
export async function withToast<T>(fn: () => Promise<T>, success: string) {
  try {
    const r = await fn();
    toast.success(success);
    return r;
  } catch (e) {
    toast.error(errorMessage(e));
    throw e;
  }
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-gradient-to-r from-accent to-primary transition-all duration-500" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
      <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{value}%</span>
    </div>
  );
}

export function LoadingBlock() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
      <Skeleton className="h-64" />
    </div>
  );
}

export function ErrorBlock({ message }: { message: string }) {
  return <Card className="border-danger/30 p-6 text-sm text-danger" role="alert">{message}</Card>;
}
