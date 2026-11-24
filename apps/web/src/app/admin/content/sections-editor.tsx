'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useCan } from '@/components/dashboard/session';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox, Field, Textarea } from '@/components/ui/form';
import { apiPatch, errorMessage } from '@/lib/api-client';

interface Section { id: number; sectionKey: string; type: string; title: string | null; content: Record<string, unknown>; isVisible: boolean; sortOrder: number }

const HELP: Record<string, string> = {
  hero: 'Keys: eyebrow, heading (sentences after the first ". " are highlighted), subheading, primaryCta{label,href}, secondaryCta{label,href}',
  trust: 'items: [{label, value(number), suffix}] — ONLY verified figures. badges: ["…"]. Leave items empty to hide statistics.',
  why: 'heading, items: [{icon, title, text}]',
  process: 'heading, steps: [{title, text}]',
  cta: 'heading, text, button{label, href}',
};

/** Structured JSON editor for homepage sections (validated before save). */
export function PageSectionsEditor({ pageId, sections }: { pageId: number; sections: Section[] }) {
  const can = useCan();
  if (!sections.length) return null;
  return (
    <div className="mt-10 space-y-4">
      <h2 className="text-lg font-bold">Page sections</h2>
      {sections.map((s) => <SectionCard key={s.id} s={s} pageId={pageId} writable={can('cms.manage')} />)}
    </div>
  );
}

function SectionCard({ s, writable }: { s: Section; pageId: number; writable: boolean }) {
  const [json, setJson] = useState(JSON.stringify(s.content, null, 2));
  const [visible, setVisible] = useState(s.isVisible);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    let content: unknown;
    try {
      content = JSON.parse(json);
    } catch {
      return toast.error('Invalid JSON — fix the syntax before saving');
    }
    setBusy(true);
    try {
      await apiPatch(`/admin/page-sections/${s.id}`, { content, isVisible: visible });
      toast.success(`Section "${s.sectionKey}" saved`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle className="capitalize">{s.title ?? s.sectionKey}</CardTitle>
        <Checkbox label="Visible" checked={visible} disabled={!writable} onChange={(e) => setVisible(e.target.checked)} />
      </CardHeader>
      <CardContent className="space-y-3">
        <Field label="Content (JSON)" htmlFor={`sec-${s.id}`} hint={HELP[s.sectionKey]}>
          <Textarea id={`sec-${s.id}`} rows={10} className="font-mono text-xs" value={json} onChange={(e) => setJson(e.target.value)} disabled={!writable} />
        </Field>
        {writable && <Button size="sm" onClick={save} loading={busy}>Save section</Button>}
      </CardContent>
    </Card>
  );
}
