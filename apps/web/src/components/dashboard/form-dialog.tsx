'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button, type ButtonProps } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/overlays';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';

export type DField = {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'number' | 'money' | 'date' | 'textarea' | 'select' | 'checkbox' | 'url';
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
  full?: boolean;
  placeholder?: string;
};

/**
 * Declarative modal form. Values are passed to onSubmit; server validation errors
 * (VALIDATION_FAILED) are mapped back to fields.
 */
export function FormDialog({ trigger, title, description, fields, initial, onSubmit, submitLabel = 'Save', triggerVariant = 'primary', triggerSize = 'sm', wide }: {
  trigger: React.ReactNode;
  title: string;
  description?: string;
  fields: DField[];
  initial?: Record<string, unknown>;
  onSubmit: (values: Record<string, unknown>) => Promise<unknown>;
  submitLabel?: string;
  triggerVariant?: ButtonProps['variant'];
  triggerSize?: ButtonProps['size'];
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Record<string, unknown>>(initial ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setV(initial ?? {});
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing = fields.filter((f) => f.required && (v[f.name] === undefined || v[f.name] === ''));
    if (missing.length) return setErrors(Object.fromEntries(missing.map((f) => [f.name, 'Required'])));
    const out: Record<string, unknown> = {};
    for (const f of fields) {
      const x = v[f.name];
      if (x === undefined || x === '') continue;
      out[f.name] = f.type === 'number' || f.type === 'money' ? Number(x) : f.type === 'date' ? new Date(String(x)).toISOString() : x;
    }
    setBusy(true);
    try {
      await onSubmit(out);
      setOpen(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        toast.error(err.message);
      } else toast.error('Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant={triggerVariant} size={triggerSize}>{trigger}</Button></DialogTrigger>
      <DialogContent title={title} description={description} wide={wide}>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className={cn('grid gap-4', wide && 'sm:grid-cols-2')}>
            {fields.map((f) => {
              const id = `fd-${f.name}`;
              const val = v[f.name];
              const set = (x: unknown) => setV((p) => ({ ...p, [f.name]: x }));
              if (f.type === 'checkbox') return <Checkbox key={f.name} label={f.label} checked={!!val} onChange={(e) => set(e.target.checked)} className={cn(wide && 'sm:col-span-2')} />;
              const control =
                f.type === 'textarea' ? <Textarea id={id} rows={4} value={String(val ?? '')} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} />
                : f.type === 'select' ? <Select id={id} value={String(val ?? '')} onChange={(e) => set(e.target.value)}><option value="">Select…</option>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>
                : <Input id={id} type={f.type === 'money' ? 'number' : f.type ?? 'text'} step={f.type === 'money' ? '0.01' : undefined} value={String(val ?? '')} onChange={(e) => set(e.target.value)} placeholder={f.placeholder} />;
              return <Field key={f.name} label={f.label} htmlFor={id} required={f.required} error={errors[f.name]} hint={f.hint} className={cn(wide && (f.full || f.type === 'textarea') && 'sm:col-span-2')}>{control}</Field>;
            })}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>{submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export const opts = (values: readonly string[], fmt: (v: string) => string = (x) => x) => values.map((v) => ({ value: v, label: fmt(v) }));
