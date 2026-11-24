'use client';

import { AlertCircle, AlertTriangle, CheckCircle2, Copy, ExternalLink, Eye, Plus, RefreshCcw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useCan } from '@/components/dashboard/session';
import { useApi, type Paged } from '@/components/dashboard/use-api';
import { ConfirmAction, ErrorBlock, LoadingBlock, PageHeader, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form';
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api-client';
import { cn, slugify } from '@/lib/utils';

interface Quality { score: number; wordCount: number; maxSimilarity: number; mostSimilarSlug: string | null; passed: boolean; issues: { level: 'error' | 'warning'; code: string; message: string }[] }
interface Loc {
  publicId: string; status: string; countryId: number; stateId: number | null; cityId: number | null; slug: string; primaryKeyword: string; secondaryKeywords: string[] | null;
  seoTitle: string; metaDescription: string; h1: string; heroDescription: string | null; introduction: string | null; localChallenges: string | null; industryInfo: string | null;
  ctaTitle: string | null; ctaText: string | null; ctaButtonLabel: string | null; ctaButtonUrl: string | null; heroImageUrl: string | null; canonicalUrl: string | null; robotsIndex: boolean; robotsFollow: boolean;
  schemaSettings: { serviceType?: string; areaServed?: string; includeFaqSchema?: boolean } | null; qualityScore: number | null; qualityReport: Quality | null;
  services: { serviceId: number; customDescription: string | null }[]; faqs: { question: string; answer: string }[]; links: { label: string; url: string }[]; caseStudyIds: number[]; testimonialIds: number[];
}
type Opt = { id: number; name?: string; title?: string; authorName?: string; status?: string; isVerified?: boolean };

const EMPTY: Partial<Loc> = { slug: '', primaryKeyword: '', seoTitle: '', metaDescription: '', h1: '', robotsIndex: false, robotsFollow: true, services: [], faqs: [], links: [], caseStudyIds: [], testimonialIds: [], secondaryKeywords: [], schemaSettings: { includeFaqSchema: true } };

export default function LocationEditorPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const can = useCan();
  const isNew = id === 'new';
  const { data, error, setData } = useApi<Loc>(isNew ? null : `/admin/locations/${id}`);
  const countries = useApi<Paged<Opt & { code: string }>>('/admin/countries', { pageSize: 100 });
  const [v, setV] = useState<Partial<Loc>>(EMPTY);
  const [cities, setCities] = useState<(Opt & { stateId: number | null })[]>([]);
  const services = useApi<Paged<Opt>>('/admin/services', { pageSize: 100 });
  const caseStudies = useApi<Paged<Opt>>(can('portfolio.manage') ? '/admin/case-studies' : null, { pageSize: 100 });
  const testimonials = useApi<Paged<Opt>>(can('portfolio.manage') ? '/admin/testimonials' : null, { pageSize: 100 });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const quality = (data?.qualityReport ?? null) as Quality | null;

  useEffect(() => { if (data) setV(data); }, [data]);
  useEffect(() => {
    if (!v.countryId) return setCities([]);
    apiGet<Paged<Opt & { stateId: number | null }>>('/admin/cities', { countryId: v.countryId, pageSize: 100, sort: 'name', order: 'asc' }).then((r) => setCities(r.data)).catch(() => setCities([]));
  }, [v.countryId]);

  if (error) return <ErrorBlock message={error.message} />;
  if (!isNew && !data) return <LoadingBlock />;
  const writable = can('location.write') && (v.status !== 'PUBLISHED' || can('location.publish'));
  const set = <K extends keyof Loc>(k: K, val: Loc[K]) => { setV((p) => ({ ...p, [k]: val })); setErrors((e) => ({ ...e, [k]: '' })); };

  const save = async () => {
    setSaving(true);
    const { publicId: _p, status: _s, qualityScore: _q, qualityReport: _r, ...body } = v as Loc & Record<string, unknown>;
    const payload = Object.fromEntries(Object.entries(body).filter(([k]) => ['countryId', 'stateId', 'cityId', 'slug', 'primaryKeyword', 'secondaryKeywords', 'seoTitle', 'metaDescription', 'h1', 'heroDescription', 'introduction', 'localChallenges', 'industryInfo', 'ctaTitle', 'ctaText', 'ctaButtonLabel', 'ctaButtonUrl', 'heroImageUrl', 'canonicalUrl', 'robotsIndex', 'robotsFollow', 'schemaSettings', 'services', 'faqs', 'links', 'caseStudyIds', 'testimonialIds'].includes(k)).map(([k, x]) => [k, x === '' ? null : x]));
    try {
      const r = isNew ? await apiPost<Loc>('/admin/locations', payload) : await apiPatch<Loc>(`/admin/locations/${id}`, payload);
      toast.success('Saved — quality checks re-run');
      if (isNew) router.replace(`/admin/locations/${r.publicId}`);
      else setData(r);
    } catch (e) {
      if (e instanceof ApiError) { setErrors(e.fieldErrors); toast.error(e.message); }
    } finally { setSaving(false); }
  };
  const transition = (action: string) => withToast(async () => setData(await apiPost<Loc>(`/admin/locations/${id}/${action}`)), 'Status updated').catch((e: unknown) => {
    if (e instanceof ApiError && Array.isArray(e.details)) (e.details as { message: string }[]).slice(0, 4).forEach((d) => toast.error(d.message));
  });

  const words = [v.heroDescription, v.introduction, v.localChallenges, v.industryInfo, ...(v.faqs ?? []).map((f) => `${f.question} ${f.answer}`)].join(' ').split(/\s+/).filter(Boolean).length;
  const country = countries.data?.data.find((c) => c.id === v.countryId);

  return (
    <>
      <PageHeader
        title={isNew ? 'New location page' : v.h1 || 'Location page'}
        description={!isNew && <span className="flex flex-wrap items-center gap-2"><StatusBadge status={v.status} />{v.robotsIndex ? <Badge tone="green">index</Badge> : <Badge>noindex</Badge>}<span>/{v.slug}</span></span>}
        actions={!isNew && (
          <>
            <Button asChild variant="outline" size="sm"><Link href={`/admin/preview/locations/${id}`} target="_blank"><Eye />Preview</Link></Button>
            {v.status === 'PUBLISHED' && <Button asChild variant="outline" size="sm"><Link href={`/${v.slug}`} target="_blank"><ExternalLink />Live</Link></Button>}
            {can('location.write') && <Button variant="outline" size="sm" onClick={() => withToast(async () => { const c = await apiPost<Loc>(`/admin/locations/${id}/duplicate`); router.push(`/admin/locations/${c.publicId}`); }, 'Duplicated as noindex draft — rewrite before publishing')}><Copy />Duplicate as draft</Button>}
            {can('location.write') && ['DRAFT', 'UNPUBLISHED'].includes(v.status!) && <Button variant="outline" size="sm" onClick={() => transition('submit-review')}>Submit for review</Button>}
            {can('location.publish') && v.status !== 'PUBLISHED' && v.status !== 'ARCHIVED' && <ConfirmAction variant="primary" label="Publish" title="Publish this location page?" description="The page will be live and, if set to index, submitted via the sitemap. Quality checks run again before publishing." onConfirm={() => transition('publish')} />}
            {can('location.publish') && v.status === 'PUBLISHED' && <ConfirmAction label="Unpublish" title="Unpublish this page?" onConfirm={() => transition('unpublish')} />}
            {can('location.publish') && v.status !== 'ARCHIVED' && <ConfirmAction label="Archive" title="Archive this page?" onConfirm={() => transition('archive')} />}
            {can('location.publish') && <ConfirmAction variant="danger" label={<Trash2 />} title="Delete this location page?" onConfirm={async () => { await apiDelete(`/admin/locations/${id}`); router.replace('/admin/locations'); }} />}
          </>
        )}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Location & URL</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Country" htmlFor="l-country" required><Select id="l-country" disabled={!writable} value={v.countryId ?? ''} onChange={(e) => { set('countryId', Number(e.target.value)); set('cityId', null); }}><option value="">Select…</option>{countries.data?.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="City" htmlFor="l-city" hint="Add cities under Geography if missing"><Select id="l-city" disabled={!writable} value={v.cityId ?? ''} onChange={(e) => {
                const cid = e.target.value ? Number(e.target.value) : null;
                const city = cities.find((c) => c.id === cid);
                setV((p) => ({ ...p, cityId: cid, stateId: city?.stateId ?? null, ...(isNew && city && !p.slug ? { slug: `digital-marketing-agency-in-${slugify(city.name!)}`, h1: `Digital Marketing Agency in ${city.name}`, primaryKeyword: `digital marketing agency in ${city.name}` } : {}) }));
              }}><option value="">— Country-level page —</option>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
              <Field label="Slug" htmlFor="l-slug" required error={errors.slug} hint={`theseorush.com/${v.slug || '…'}`} className="sm:col-span-2"><Input id="l-slug" disabled={!writable} value={v.slug ?? ''} onChange={(e) => set('slug', slugify(e.target.value))} /></Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>SEO</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Primary keyword" htmlFor="l-pk" required error={errors.primaryKeyword}><Input id="l-pk" disabled={!writable} value={v.primaryKeyword ?? ''} onChange={(e) => set('primaryKeyword', e.target.value)} /></Field>
              <Field label="Secondary keywords" htmlFor="l-sk" hint="Comma separated"><Input id="l-sk" disabled={!writable} value={(v.secondaryKeywords ?? []).join(', ')} onChange={(e) => set('secondaryKeywords', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))} /></Field>
              <Field label="SEO title" htmlFor="l-title" required error={errors.seoTitle} hint={`${(v.seoTitle ?? '').length}/65`} className="sm:col-span-2"><Input id="l-title" maxLength={70} disabled={!writable} value={v.seoTitle ?? ''} onChange={(e) => set('seoTitle', e.target.value)} /></Field>
              <Field label="Meta description" htmlFor="l-meta" required error={errors.metaDescription} hint={`${(v.metaDescription ?? '').length}/165`} className="sm:col-span-2"><Textarea id="l-meta" maxLength={170} rows={2} disabled={!writable} value={v.metaDescription ?? ''} onChange={(e) => set('metaDescription', e.target.value)} /></Field>
              <Field label="H1" htmlFor="l-h1" required error={errors.h1} className="sm:col-span-2"><Input id="l-h1" disabled={!writable} value={v.h1 ?? ''} onChange={(e) => set('h1', e.target.value)} /></Field>
              <Field label="Canonical URL" htmlFor="l-can" hint="Leave empty for self-canonical"><Input id="l-can" disabled={!writable} value={v.canonicalUrl ?? ''} onChange={(e) => set('canonicalUrl', e.target.value)} /></Field>
              <div className="flex flex-col justify-end gap-2">
                <Checkbox label="Allow indexing (requires passing quality gate to publish)" disabled={!writable} checked={!!v.robotsIndex} onChange={(e) => set('robotsIndex', e.target.checked)} />
                <Checkbox label="Allow following links" disabled={!writable} checked={v.robotsFollow !== false} onChange={(e) => set('robotsFollow', e.target.checked)} />
              </div>
              <Field label="Schema: service type" htmlFor="l-st" hint="Service structured data (no LocalBusiness unless you have a real office)"><Input id="l-st" disabled={!writable} value={v.schemaSettings?.serviceType ?? ''} onChange={(e) => set('schemaSettings', { ...v.schemaSettings, serviceType: e.target.value })} /></Field>
              <Field label="Schema: area served" htmlFor="l-as"><Input id="l-as" disabled={!writable} value={v.schemaSettings?.areaServed ?? ''} onChange={(e) => set('schemaSettings', { ...v.schemaSettings, areaServed: e.target.value })} placeholder={country?.name} /></Field>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Content</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Write genuinely local, accurate content. City-name swapping is detected and blocked. Do not claim a physical office or local clients unless true. Markdown is supported.</p>
              {([['heroDescription', 'Hero description', 3], ['introduction', 'Introduction', 10], ['localChallenges', 'Local business challenges', 8], ['industryInfo', 'Industry information', 6]] as const).map(([k, label, rows]) => (
                <Field key={k} label={label} htmlFor={`l-${k}`}><Textarea id={`l-${k}`} rows={rows} disabled={!writable} value={(v[k] as string) ?? ''} onChange={(e) => set(k, e.target.value)} /></Field>
              ))}
              <p className="text-xs text-muted-foreground">{words} words</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>Services offered here</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {services.data?.data.map((s) => {
                  const on = (v.services ?? []).some((x) => x.serviceId === s.id);
                  return <button key={s.id} type="button" disabled={!writable} aria-pressed={on} onClick={() => set('services', on ? v.services!.filter((x) => x.serviceId !== s.id) : [...(v.services ?? []), { serviceId: s.id, customDescription: null }])} className={cn('rounded-full border px-3 py-1 text-xs font-medium', on ? 'border-primary bg-primary/15 text-primary-strong' : 'border-border hover:border-primary')}>{s.name}</button>;
                })}
              </div>
              {(v.services ?? []).map((s, i) => (
                <Field key={s.serviceId} label={`Local description — ${services.data?.data.find((x) => x.id === s.serviceId)?.name ?? ''}`} htmlFor={`svc-${s.serviceId}`} hint="Optional: how this service applies in this location">
                  <Textarea id={`svc-${s.serviceId}`} rows={2} disabled={!writable} value={s.customDescription ?? ''} onChange={(e) => set('services', v.services!.map((x, j) => (j === i ? { ...x, customDescription: e.target.value || null } : x)))} />
                </Field>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex-row items-center justify-between"><CardTitle>FAQs</CardTitle>{writable && <Button variant="outline" size="sm" onClick={() => set('faqs', [...(v.faqs ?? []), { question: '', answer: '' }])}><Plus />Add FAQ</Button>}</CardHeader>
            <CardContent className="space-y-3">
              {(v.faqs ?? []).map((f, i) => (
                <div key={i} className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[1fr_auto]">
                  <div className="space-y-2">
                    <Input aria-label="Question" placeholder="Question" disabled={!writable} value={f.question} onChange={(e) => set('faqs', v.faqs!.map((x, j) => (j === i ? { ...x, question: e.target.value } : x)))} />
                    <Textarea aria-label="Answer" placeholder="Answer" rows={2} disabled={!writable} value={f.answer} onChange={(e) => set('faqs', v.faqs!.map((x, j) => (j === i ? { ...x, answer: e.target.value } : x)))} />
                  </div>
                  {writable && <Button variant="ghost" size="icon" aria-label="Remove FAQ" onClick={() => set('faqs', v.faqs!.filter((_, j) => j !== i))}><Trash2 className="text-danger" /></Button>}
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Social proof, internal links & CTA</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {[['caseStudyIds', 'Case studies (only verified & published will display)', caseStudies.data?.data, 'title'], ['testimonialIds', 'Testimonials (only verified with consent will display)', testimonials.data?.data, 'authorName']].map(([k, label, list, lk]) => (
                <Field key={k as string} label={label as string}>
                  <div className="flex flex-wrap gap-2">
                    {((list as Opt[]) ?? []).map((o) => {
                      const key = k as 'caseStudyIds' | 'testimonialIds';
                      const on = (v[key] ?? []).includes(o.id);
                      return <button key={o.id} type="button" disabled={!writable} aria-pressed={on} onClick={() => set(key, on ? v[key]!.filter((x) => x !== o.id) : [...(v[key] ?? []), o.id])} className={cn('rounded-full border px-3 py-1 text-xs', on ? 'border-primary bg-primary/15' : 'border-border')}>{String(o[lk as keyof Opt])} {o.status !== 'PUBLISHED' && '(draft)'}</button>;
                    })}
                    {!(list as Opt[] | undefined)?.length && <span className="text-xs text-muted-foreground">None available</span>}
                  </div>
                </Field>
              ))}
              <Field label="Internal links" hint="One per line: Label|/path">
                <Textarea rows={3} disabled={!writable} value={(v.links ?? []).map((l) => `${l.label}|${l.url}`).join('\n')} onChange={(e) => set('links', e.target.value.split('\n').map((l) => l.split('|')).filter((p) => p[0] && p[1]).map(([label, url]) => ({ label: label.trim(), url: url.trim() })))} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="CTA title" htmlFor="l-ctat"><Input id="l-ctat" disabled={!writable} value={v.ctaTitle ?? ''} onChange={(e) => set('ctaTitle', e.target.value)} /></Field>
                <Field label="Hero image URL" htmlFor="l-img"><Input id="l-img" disabled={!writable} value={v.heroImageUrl ?? ''} onChange={(e) => set('heroImageUrl', e.target.value)} /></Field>
                <Field label="CTA text" htmlFor="l-ctx" className="sm:col-span-2"><Textarea id="l-ctx" rows={2} disabled={!writable} value={v.ctaText ?? ''} onChange={(e) => set('ctaText', e.target.value)} /></Field>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 xl:sticky xl:top-20 xl:self-start">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Quality gate</CardTitle>
              {!isNew && <Button variant="ghost" size="icon" aria-label="Re-run checks" onClick={() => withToast(async () => { await apiPost(`/admin/locations/${id}/quality`); setData(await apiGet<Loc>(`/admin/locations/${id}`)); }, 'Checks re-run')}><RefreshCcw /></Button>}
            </CardHeader>
            <CardContent>
              {quality ? (
                <>
                  <div className="flex items-end gap-3">
                    <span className={cn('font-display text-4xl font-extrabold', quality.score >= 80 ? 'text-success' : quality.score >= 50 ? 'text-warning' : 'text-danger')}>{quality.score}</span>
                    <span className="pb-1 text-sm text-muted-foreground">/ 100 · {quality.passed ? 'passes' : 'blocked'}</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">{quality.wordCount} words · max similarity {Math.round(quality.maxSimilarity * 100)}%{quality.mostSimilarSlug ? ` (/${quality.mostSimilarSlug})` : ''}</p>
                  <ul className="mt-4 space-y-2">
                    {quality.issues.length === 0 && <li className="flex items-center gap-2 text-sm text-success"><CheckCircle2 className="size-4" />All checks passed</li>}
                    {quality.issues.map((i) => (
                      <li key={i.code + i.message} className="flex gap-2 text-sm">{i.level === 'error' ? <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />}<span>{i.message}</span></li>
                    ))}
                  </ul>
                </>
              ) : <p className="text-sm text-muted-foreground">Save the page to run quality checks.</p>}
            </CardContent>
          </Card>
          {writable ? <Button className="w-full" size="lg" onClick={save} loading={saving}>{isNew ? 'Create draft' : 'Save changes'}</Button> : <p className="text-sm text-muted-foreground">{v.status === 'PUBLISHED' ? 'Published pages can only be edited by users with publish permission.' : 'Read-only access'}</p>}
        </div>
      </div>
    </>
  );
}
