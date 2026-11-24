'use client';

import { AVAILABILITY, PAYOUT_METHODS, RATE_UNITS, SKILL_LEVELS, SUPPORTED_CURRENCIES } from '@tsr/shared';
import { ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileList, FileUploader } from '@/components/dashboard/files';
import { FormDialog } from '@/components/dashboard/form-dialog';
import { ProfileSecurityPage } from '@/components/dashboard/shared-pages';
import { useApi } from '@/components/dashboard/use-api';
import { LoadingBlock, PageHeader, withToast } from '@/components/dashboard/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, StatusBadge } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/overlays';
import { ApiError, apiDelete, apiPatch, apiPost } from '@/lib/api-client';
import { humanize, initials } from '@/lib/utils';

interface Profile {
  publicId: string; headline: string | null; introduction: string | null; country: string; city: string | null; experienceYears: number; availability: string; expectedRate: string | null; rateUnit: string; currencyCode: string; portfolioUrl: string | null; approvalStatus: string;
  user: { fullName: string; email: string; phone: string | null; avatarUrl: string | null };
  skills: { level: string; skill: { name: string } }[]; portfolioItems: { id: number; title: string; description: string | null; url: string | null }[];
  resume: { id: string; name: string; size: number; mimeType: string } | null;
  payoutDetails: Record<string, string> | null;
}

export default function FreelancerProfilePage() {
  const { data, setData } = useApi<Profile>('/portal/freelancer/profile');
  const [v, setV] = useState<Record<string, unknown>>({});
  const [skills, setSkills] = useState<{ name: string; level: string }[]>([]);
  const [skillInput, setSkillInput] = useState('');
  useEffect(() => {
    if (!data) return;
    setV({ fullName: data.user.fullName, phone: data.user.phone ?? '', headline: data.headline ?? '', introduction: data.introduction ?? '', country: data.country, city: data.city ?? '', experienceYears: data.experienceYears, availability: data.availability, expectedRate: data.expectedRate ?? '', rateUnit: data.rateUnit, currencyCode: data.currencyCode, portfolioUrl: data.portfolioUrl ?? '' });
    setSkills(data.skills.map((s) => ({ name: s.skill.name, level: s.level })));
  }, [data]);
  if (!data) return <LoadingBlock />;
  const set = (k: string, x: unknown) => setV((p) => ({ ...p, [k]: x }));

  const save = async () => {
    try {
      const body = { ...v, phone: v.phone || null, headline: v.headline || null, city: v.city || null, portfolioUrl: v.portfolioUrl || null, expectedRate: v.expectedRate === '' ? null : Number(v.expectedRate), experienceYears: Number(v.experienceYears), skills };
      setData(await apiPatch<Profile>('/portal/freelancer/profile', body));
      toast.success('Profile saved');
    } catch (e) { toast.error(e instanceof ApiError ? `${e.message}${Object.values(e.fieldErrors)[0] ? `: ${Object.values(e.fieldErrors)[0]}` : ''}` : 'Save failed'); }
  };

  return (
    <>
      <PageHeader title="My profile" description={<span className="flex items-center gap-2">Approval status <StatusBadge status={data.approvalStatus} /></span>} actions={<Button onClick={save}>Save profile</Button>} />
      <Tabs defaultValue="profile">
        <TabsList><TabsTrigger value="profile">Profile</TabsTrigger><TabsTrigger value="files">Photo, resume & portfolio</TabsTrigger><TabsTrigger value="payout">Payout details</TabsTrigger><TabsTrigger value="security">Security</TabsTrigger></TabsList>
        <TabsContent value="profile">
          <Card>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
              <Field label="Full name" htmlFor="fp-name"><Input id="fp-name" value={String(v.fullName ?? '')} onChange={(e) => set('fullName', e.target.value)} /></Field>
              <Field label="Phone" htmlFor="fp-phone"><Input id="fp-phone" value={String(v.phone ?? '')} onChange={(e) => set('phone', e.target.value)} /></Field>
              <Field label="Headline" htmlFor="fp-head" className="sm:col-span-2"><Input id="fp-head" value={String(v.headline ?? '')} onChange={(e) => set('headline', e.target.value)} /></Field>
              <Field label="Country" htmlFor="fp-country"><Input id="fp-country" value={String(v.country ?? '')} onChange={(e) => set('country', e.target.value)} /></Field>
              <Field label="City" htmlFor="fp-city"><Input id="fp-city" value={String(v.city ?? '')} onChange={(e) => set('city', e.target.value)} /></Field>
              <Field label="Experience (years)" htmlFor="fp-exp"><Input id="fp-exp" type="number" min={0} value={String(v.experienceYears ?? 0)} onChange={(e) => set('experienceYears', e.target.value)} /></Field>
              <Field label="Availability" htmlFor="fp-av"><Select id="fp-av" value={String(v.availability)} onChange={(e) => set('availability', e.target.value)}>{AVAILABILITY.map((a) => <option key={a} value={a}>{humanize(a)}</option>)}</Select></Field>
              <Field label="Expected rate" htmlFor="fp-rate"><Input id="fp-rate" type="number" step="0.01" value={String(v.expectedRate ?? '')} onChange={(e) => set('expectedRate', e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Per" htmlFor="fp-unit"><Select id="fp-unit" value={String(v.rateUnit)} onChange={(e) => set('rateUnit', e.target.value)}>{RATE_UNITS.map((r) => <option key={r} value={r}>{humanize(r)}</option>)}</Select></Field>
                <Field label="Currency" htmlFor="fp-cur"><Select id="fp-cur" value={String(v.currencyCode)} onChange={(e) => set('currencyCode', e.target.value)}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
              </div>
              <Field label="Portfolio URL" htmlFor="fp-port" className="sm:col-span-2"><Input id="fp-port" type="url" value={String(v.portfolioUrl ?? '')} onChange={(e) => set('portfolioUrl', e.target.value)} /></Field>
              <Field label="Introduction" htmlFor="fp-intro" className="sm:col-span-2"><Textarea id="fp-intro" rows={6} value={String(v.introduction ?? '')} onChange={(e) => set('introduction', e.target.value)} /></Field>
              <Field label="Skills" htmlFor="fp-skill" className="sm:col-span-2" hint="Press Enter to add">
                <div className="mb-2 flex flex-wrap gap-2">
                  {skills.map((s, i) => (
                    <span key={s.name} className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs">
                      {s.name}
                      <select aria-label={`${s.name} level`} className="bg-transparent text-xs" value={s.level} onChange={(e) => setSkills(skills.map((x, j) => (j === i ? { ...x, level: e.target.value } : x)))}>{SKILL_LEVELS.map((l) => <option key={l} value={l}>{humanize(l)}</option>)}</select>
                      <button type="button" aria-label={`Remove ${s.name}`} onClick={() => setSkills(skills.filter((_, j) => j !== i))}><X className="size-3" /></button>
                    </span>
                  ))}
                </div>
                <Input id="fp-skill" value={skillInput} onChange={(e) => setSkillInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && skillInput.trim()) { e.preventDefault(); if (!skills.some((s) => s.name === skillInput.trim())) setSkills([...skills, { name: skillInput.trim(), level: 'INTERMEDIATE' }]); setSkillInput(''); } }} />
              </Field>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="files">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Profile photo</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex size-20 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-xl font-bold text-primary-strong">{data.user.avatarUrl ? <img src={data.user.avatarUrl} alt="" className="size-full object-cover" /> : initials(data.user.fullName)}</div>
                <FileUploader category="AVATAR" accept="image/png,image/jpeg,image/webp" multiple={false} label="Upload a square photo (PNG/JPG/WebP)" onUploaded={() => location.reload()} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Resume</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {data.resume && <FileList files={[data.resume]} />}
                <FileUploader category="RESUME" accept=".pdf,.doc,.docx" multiple={false} label="Upload your resume (PDF or Word)" onUploaded={() => location.reload()} />
              </CardContent>
            </Card>
            <Card className="lg:col-span-2">
              <CardHeader className="flex-row items-center justify-between"><CardTitle>Portfolio</CardTitle>
                <FormDialog trigger={<><Plus />Add item</>} triggerVariant="outline" title="Add portfolio item" fields={[{ name: 'title', label: 'Title', required: true }, { name: 'url', label: 'Link', type: 'url' }, { name: 'description', label: 'Description', type: 'textarea' }]} onSubmit={async (x) => setData(await apiPost<Profile>('/portal/freelancer/portfolio', x))} />
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-border">
                  {data.portfolioItems.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                      <div><p className="font-medium">{p.title}</p>{p.description && <p className="text-muted-foreground">{p.description}</p>}{p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary-strong hover:underline"><ExternalLink className="size-3" />{p.url}</a>}</div>
                      <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => withToast(async () => setData(await apiDelete<Profile>(`/portal/freelancer/portfolio/${p.id}`)), 'Removed')}><Trash2 className="text-danger" /></Button>
                    </li>
                  ))}
                  {!data.portfolioItems.length && <li className="py-3 text-sm text-muted-foreground">Add links to work you are proud of.</li>}
                </ul>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="payout">
          <Card>
            <CardHeader><CardTitle>Payout details</CardTitle><p className="text-sm text-muted-foreground">Encrypted at rest (AES-256-GCM). Only finance approvers can view them, and every access is logged.</p></CardHeader>
            <CardContent className="space-y-4">
              {data.payoutDetails && <p className="text-sm">On file: {humanize(data.payoutDetails.method)} {data.payoutDetails.accountNumber ?? data.payoutDetails.upiId ?? data.payoutDetails.email ?? ''}</p>}
              <FormDialog trigger={data.payoutDetails ? 'Update payout details' : 'Add payout details'} title="Payout details" initial={{ method: 'BANK_TRANSFER' }} fields={[
                { name: 'method', label: 'Method', type: 'select', options: PAYOUT_METHODS.map((m) => ({ value: m, label: humanize(m) })), required: true }, { name: 'accountName', label: 'Account holder name' },
                { name: 'accountNumber', label: 'Account number' }, { name: 'ifsc', label: 'IFSC / SWIFT' }, { name: 'upiId', label: 'UPI ID' }, { name: 'email', label: 'PayPal / Wise email' }, { name: 'notes', label: 'Notes', type: 'textarea' },
              ]} onSubmit={async (x) => setData(await apiPatch<Profile>('/portal/freelancer/profile', { payoutDetails: x }))} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="security"><ProfileSecurityPage /></TabsContent>
      </Tabs>
    </>
  );
}
