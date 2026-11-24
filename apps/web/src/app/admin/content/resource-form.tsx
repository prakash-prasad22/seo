'use client';

import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useCan } from '@/components/dashboard/session';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { ConfirmAction } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form';
import { ApiError, apiDelete, apiPatch, apiPost } from '@/lib/api-client';
import { cn, humanize, slugify } from '@/lib/utils';
import type { FieldDef, ResourceConfig } from './config';

type Values = Record<string, unknown>;

function RelationSelect({ f, value, onChange }: { f: Extract<FieldDef, { type: 'relation' }>; value: unknown; onChange: (v: unknown) => void }) {
  const { data } = useApi<Paged<Values>>(f.endpoint, { pageSize: 100, ...f.query });
  return (
    <Select id={f.name} value={value == null ? '' : String(value)} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
      <option value="">— None —</option>
      {(data?.data ?? []).map((o) => <option key={String(o.id)} value={String(o.id)}>{String(o[f.labelKey])}</option>)}
    </Select>
  );
}

function MultiRelation({ f, value, onChange }: { f: Extract<FieldDef, { type: 'multi-relation' }>; value: number[]; onChange: (v: number[]) => void }) {
  const { data } = useApi<Paged<Values>>(f.endpoint, { pageSize: 100 });
  return (
    <div className="flex flex-wrap gap-2">
      {(data?.data ?? []).map((o) => {
        const id = Number(o.id);
        const on = value.includes(id);
        return (
          <button key={id} type="button" onClick={() => onChange(on ? value.filter((x) => x !== id) : [...value, id])} aria-pressed={on} className={cn('rounded-full border px-3 py-1 text-xs font-medium transition-colors', on ? 'border-primary bg-primary/15 text-primary-strong' : 'border-border hover:border-primary')}>
            {String(o[f.labelKey])}
          </button>
        );
      })}
      {!data?.data.length && <span className="text-xs text-muted-foreground">None defined yet.</span>}
    </div>
  );
}

function Repeater({ f, value, onChange }: { f: Extract<FieldDef, { type: 'repeater' }>; value: Values[]; onChange: (v: Values[]) => void }) {
  const set = (i: number, k: string, v: unknown) => onChange(value.map((row, ri) => (ri === i ? { ...row, [k]: v } : row)));
  return (
    <div className="space-y-3">
      {value.map((row, i) => (
        <div key={i} className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-[1fr_auto]">
          <div className="grid gap-3 sm:grid-cols-2">
            {f.fields.map((sf) =>
              sf.type === 'boolean' ? (
                <Checkbox key={sf.name} label={sf.label} checked={row[sf.name] !== false} onChange={(e) => set(i, sf.name, e.target.checked)} />
              ) : sf.type === 'textarea' ? (
                <Textarea key={sf.name} aria-label={sf.label} placeholder={sf.label} rows={2} value={String(row[sf.name] ?? '')} onChange={(e) => set(i, sf.name, e.target.value)} className="sm:col-span-2" />
              ) : (
                <Input key={sf.name} aria-label={sf.label} placeholder={sf.label} value={String(row[sf.name] ?? '')} onChange={(e) => set(i, sf.name, e.target.value)} />
              ),
            )}
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={() => onChange(value.filter((_, ri) => ri !== i))} aria-label="Remove row"><Trash2 className="text-danger" /></Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...value, {}])}><Plus />Add {f.label.toLowerCase()}</Button>
    </div>
  );
}

/** Normalise API record → form values (strip relations into ids, dates to yyyy-mm-dd). */
function toFormValues(cfg: ResourceConfig, row: Values | null): Values {
  const v: Values = { ...(cfg.defaults ?? {}) };
  if (!row) return v;
  for (const f of cfg.fields) {
    const raw = row[f.name];
    if (f.type === 'multi-relation') v[f.name] = f.valueFrom ? f.valueFrom(row) : [];
    else if (f.type === 'date') v[f.name] = raw ? String(raw).slice(0, 10) : '';
    else if (f.type === 'repeater') v[f.name] = ((raw as Values[]) ?? []).map(({ id: _i, serviceId: _s, planId: _p, sortOrder: _o, ...rest }) => rest);
    else if (f.type === 'select' && raw != null) v[f.name] = String(raw);
    else v[f.name] = raw ?? (f.type === 'boolean' ? false : '');
  }
  return v;
}

/** Form values → API payload (empty strings become null; numbers coerced). */
function toPayload(cfg: ResourceConfig, v: Values, isNew: boolean): Values {
  const out: Values = {};
  for (const f of cfg.fields) {
    let x = v[f.name];
    if (f.type === 'number' || f.type === 'money') x = x === '' || x == null ? null : Number(x);
    else if (f.type === 'select' && typeof x === 'string' && /^\d+$/.test(x) && f.options.every((o) => /^\d+$/.test(o))) x = Number(x);
    else if (f.type === 'date') x = x ? new Date(String(x)).toISOString() : null;
    else if (f.type === 'repeater') x = ((x as Values[]) ?? []).map((row, i) => ({ ...row, sortOrder: i }));
    else if (typeof x === 'string' && x.trim() === '' && f.type !== 'markdown') x = null;
    if ((isNew || f.type === 'select') && (x === null || x === undefined)) continue;
    out[f.name] = x;
  }
  return out;
}

export function ResourceForm({ cfg, resource, row, onSaved }: { cfg: ResourceConfig; resource: string; row: Values | null; onSaved?: (r: Values) => void }) {
  const router = useRouter();
  const can = useCan();
  const isNew = !row;
  const initial = useMemo(() => toFormValues(cfg, row), [cfg, row]);
  const [v, setV] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  useEffect(() => setV(initial), [initial]);
  const writable = can(...cfg.write);

  const set = (name: string, value: unknown) => {
    setV((prev) => {
      const next = { ...prev, [name]: value };
      for (const f of cfg.fields) if (f.type === 'slug' && f.from === name && !slugTouched) next[f.name] = slugify(String(value ?? ''));
      return next;
    });
    setErrors((e) => ({ ...e, [name]: '' }));
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const missing = cfg.fields.filter((f) => 'required' in f && f.required && (v[f.name] === '' || v[f.name] == null));
    if (missing.length) {
      setErrors(Object.fromEntries(missing.map((f) => [f.name, `${f.label} is required`])));
      return toast.error('Please fill in the required fields');
    }
    setSaving(true);
    try {
      const payload = toPayload(cfg, v, isNew);
      const res = isNew ? await apiPost<Values>(cfg.endpoint, payload) : await apiPatch<Values>(`${cfg.endpoint}/${row!.id}`, payload);
      toast.success(`${humanize(cfg.singular)} saved`);
      if (isNew) router.replace(`/admin/content/${resource}/${res.id}`);
      else onSaved?.(res);
    } catch (e) {
      if (e instanceof ApiError) {
        setErrors(e.fieldErrors);
        toast.error(e.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const render = (f: FieldDef) => {
    const id = f.name;
    const val = v[f.name];
    const err = errors[f.name];
    const common = { id, 'aria-invalid': !!err, disabled: !writable };
    let control: React.ReactNode;
    switch (f.type) {
      case 'textarea':
        control = <Textarea {...common} rows={3} maxLength={f.max} value={String(val ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
        break;
      case 'markdown':
        control = <Textarea {...common} rows={14} className="font-mono text-[13px]" value={String(val ?? '')} onChange={(e) => set(f.name, e.target.value)} placeholder="## Heading&#10;&#10;Paragraph text, **bold**, [links](https://…)" />;
        break;
      case 'slug':
        control = <Input {...common} value={String(val ?? '')} onChange={(e) => { setSlugTouched(true); set(f.name, slugify(e.target.value)); }} />;
        break;
      case 'number':
      case 'money':
        control = <Input {...common} type="number" step={f.type === 'money' ? '0.01' : 'step' in f ? f.step ?? '1' : '1'} value={val == null ? '' : String(val)} onChange={(e) => set(f.name, e.target.value)} />;
        break;
      case 'boolean':
        return <div key={f.name} className="flex items-end pb-2"><Checkbox label={f.label} checked={!!val} disabled={!writable} onChange={(e) => set(f.name, e.target.checked)} /></div>;
      case 'date':
        control = <Input {...common} type="date" value={String(val ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
        break;
      case 'select':
        control = <Select {...common} value={String(val ?? '')} onChange={(e) => set(f.name, e.target.value || null)}><option value="">—</option>{f.options.map((o) => <option key={o} value={o}>{/^\d+$/.test(o) ? o : humanize(o)}</option>)}</Select>;
        break;
      case 'relation':
        control = <RelationSelect f={f} value={val} onChange={(x) => set(f.name, x)} />;
        break;
      case 'multi-relation':
        control = <MultiRelation f={f} value={(val as number[]) ?? []} onChange={(x) => set(f.name, x)} />;
        break;
      case 'repeater':
        control = <Repeater f={f} value={(val as Values[]) ?? []} onChange={(x) => set(f.name, x)} />;
        break;
      case 'string-list':
        control = <Textarea {...common} rows={3} placeholder="One per line" value={((val as string[]) ?? []).join('\n')} onChange={(e) => set(f.name, e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))} />;
        break;
      case 'json':
        control = <Textarea {...common} rows={10} className="font-mono text-xs" value={typeof val === 'string' ? val : JSON.stringify(val ?? {}, null, 2)} onChange={(e) => set(f.name, e.target.value)} />;
        break;
      default:
        control = <Input {...common} type={f.type === 'url' ? 'url' : f.type === 'email' ? 'email' : 'text'} maxLength={'max' in f ? f.max : undefined} value={String(val ?? '')} onChange={(e) => set(f.name, e.target.value)} />;
    }
    const full = ('full' in f && f.full) || f.type === 'markdown' || f.type === 'repeater';
    const counter = 'max' in f && f.max ? `${String(val ?? '').length}/${f.max}` : undefined;
    return (
      <Field key={f.name} label={f.label} htmlFor={id} error={err} required={'required' in f && f.required} hint={('hint' in f && f.hint) || counter} className={cn(full && 'sm:col-span-2')}>
        {control}
      </Field>
    );
  };

  const preview = row && cfg.previewUrl?.(row);
  return (
    <form onSubmit={save} className="space-y-6">
      <Card className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">{cfg.fields.map(render)}</Card>
      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex gap-2">
          {preview && <Button asChild variant="ghost" type="button"><Link href={preview} target="_blank"><ExternalLink />View live</Link></Button>}
          {!isNew && writable && (
            <ConfirmAction variant="danger" label={<><Trash2 />Delete</>} title={`Delete this ${cfg.singular}?`} onConfirm={async () => { await apiDelete(`${cfg.endpoint}/${row!.id}`); toast.success('Deleted'); router.replace(`/admin/content/${resource}`); }} />
          )}
        </div>
        {writable ? <Button type="submit" loading={saving}>{isNew ? `Create ${cfg.singular}` : 'Save changes'}</Button> : <span className="text-sm text-muted-foreground">Read-only access</span>}
      </div>
    </form>
  );
}
