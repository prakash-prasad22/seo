'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AVAILABILITY, RATE_UNITS, registerFreelancerSchema, SUPPORTED_CURRENCIES, type RegisterFreelancerInput } from '@tsr/shared';
import { MailCheck, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form';
import { ApiError, apiPost } from '@/lib/api-client';
import { humanize } from '@/lib/utils';
import { PasswordHints } from '../register/password-hints';

/**
 * Freelancer registration. Profile photo, resume and portfolio files are uploaded
 * from the freelancer profile page after email verification (files are private
 * and require an authenticated session).
 */
export default function JoinFreelancerPage() {
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [skillInput, setSkillInput] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const form = useForm<RegisterFreelancerInput>({
    resolver: zodResolver(registerFreelancerSchema) as never,
    defaultValues: { skills: [], availability: 'PART_TIME', rateUnit: 'HOURLY', currencyCode: 'INR', experienceYears: 1, country: 'India' },
    mode: 'onTouched',
  });
  const { register, handleSubmit, watch, setValue, formState, setError: setFieldError } = form;
  const e = formState.errors;
  const skills = watch('skills');

  useEffect(() => {
    fetch('/api/v1/public/reference').then((r) => r.json()).then((j) => setSuggestions((j.skills ?? []).map((s: { name: string }) => s.name))).catch(() => undefined);
  }, []);

  const addSkill = (s: string) => {
    const v = s.trim();
    if (!v || skills.includes(v) || skills.length >= 20) return;
    setValue('skills', [...skills, v], { shouldValidate: true });
    setSkillInput('');
  };

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await apiPost('/auth/register/freelancer', values);
      setDone(values.email);
    } catch (err) {
      if (err instanceof ApiError) {
        Object.entries(err.fieldErrors).forEach(([k, m]) => setFieldError(k as keyof RegisterFreelancerInput, { message: m }));
        setError(err.message);
      } else setError('Registration failed. Please try again.');
    }
  });

  if (done) {
    return (
      <div className="text-center" role="status">
        <MailCheck className="mx-auto size-14 text-primary" />
        <h1 className="mt-4 text-2xl font-extrabold">Application received</h1>
        <p className="mt-2 text-muted-foreground">Verify your email (<b>{done}</b>), then sign in to upload your photo, resume and portfolio. Our team reviews every profile before approval.</p>
        <Button asChild className="mt-6"><Link href="/login">Go to sign in</Link></Button>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold">Join our freelancer network</h1>
      <p className="mt-2 text-muted-foreground">SEO, content, design, video, development and ads specialists welcome.</p>
      {error && <div role="alert" className="mt-6 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>}
      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="fullName" error={e.fullName?.message} required><Input id="fullName" autoComplete="name" {...register('fullName')} /></Field>
          <Field label="Phone" htmlFor="phone" error={e.phone?.message}><Input id="phone" type="tel" {...register('phone')} /></Field>
        </div>
        <Field label="Email" htmlFor="email" error={e.email?.message} required><Input id="email" type="email" autoComplete="email" {...register('email')} /></Field>
        <Field label="Password" htmlFor="password" error={e.password?.message} required>
          <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
          <PasswordHints value={watch('password') ?? ''} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Country" htmlFor="country" error={e.country?.message} required><Input id="country" {...register('country')} /></Field>
          <Field label="City" htmlFor="city"><Input id="city" {...register('city')} /></Field>
        </div>
        <Field label="Headline" htmlFor="headline" hint="e.g. Technical SEO specialist for ecommerce"><Input id="headline" {...register('headline')} /></Field>
        <Field label="Skills" htmlFor="skillInput" error={e.skills?.message} required hint="Press Enter to add a skill">
          <div className="flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <span key={s} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary-strong">
                {s}
                <button type="button" aria-label={`Remove ${s}`} onClick={() => setValue('skills', skills.filter((x) => x !== s), { shouldValidate: true })}><X className="size-3" /></button>
              </span>
            ))}
          </div>
          <Input id="skillInput" list="skill-suggestions" value={skillInput} onChange={(ev) => setSkillInput(ev.target.value)} onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ',') { ev.preventDefault(); addSkill(skillInput); } }} onBlur={() => addSkill(skillInput)} />
          <datalist id="skill-suggestions">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Experience (years)" htmlFor="experienceYears" error={e.experienceYears?.message}><Input id="experienceYears" type="number" min={0} max={60} {...register('experienceYears')} /></Field>
          <Field label="Availability" htmlFor="availability"><Select id="availability" {...register('availability')}>{AVAILABILITY.map((a) => <option key={a} value={a}>{humanize(a)}</option>)}</Select></Field>
          <Field label="Portfolio URL" htmlFor="portfolioUrl" error={e.portfolioUrl?.message}><Input id="portfolioUrl" type="url" placeholder="https://" {...register('portfolioUrl')} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Expected rate" htmlFor="expectedRate" error={e.expectedRate?.message}><Input id="expectedRate" type="number" min={0} step="0.01" {...register('expectedRate')} /></Field>
          <Field label="Per" htmlFor="rateUnit"><Select id="rateUnit" {...register('rateUnit')}>{RATE_UNITS.map((r) => <option key={r} value={r}>{humanize(r)}</option>)}</Select></Field>
          <Field label="Currency" htmlFor="currencyCode"><Select id="currencyCode" {...register('currencyCode')}>{SUPPORTED_CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
        </div>
        <Field label="Introduction" htmlFor="introduction" error={e.introduction?.message} required><Textarea id="introduction" rows={4} placeholder="Tell us about your experience, the clients you've worked with and what you do best." {...register('introduction')} /></Field>
        <Checkbox label={<>I agree to the <Link href="/terms-and-conditions" className="underline">terms</Link> and <Link href="/privacy-policy" className="underline">privacy policy</Link>.</>} {...register('acceptTerms')} />
        {e.acceptTerms && <p className="text-xs text-danger">{e.acceptTerms.message}</p>}
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>Submit application</Button>
      </form>
    </>
  );
}
