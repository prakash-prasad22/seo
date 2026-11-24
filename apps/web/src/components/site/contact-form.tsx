'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { contactFormSchema, type ContactFormInput } from '@tsr/shared';
import { CheckCircle2 } from 'lucide-react';
import Script from 'next/script';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { ApiError, apiPost } from '@/lib/api-client';

declare global {
  interface Window {
    turnstile?: { render: (el: string | HTMLElement, o: { sitekey: string; callback: (t: string) => void }) => void };
  }
}

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function ContactForm({ services, formKey = 'contact', defaultService, compact }: { services: string[]; formKey?: string; defaultService?: string; compact?: boolean }) {
  const [sent, setSent] = useState(false);
  const form = useForm<ContactFormInput>({
    resolver: zodResolver(contactFormSchema) as never,
    defaultValues: { formKey, serviceInterest: defaultService ?? '', companyWebsite2: '' },
    mode: 'onTouched',
  });
  const { register, handleSubmit, setValue, setError, formState } = form;
  const e = formState.errors;

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setValue('landingPage', window.location.pathname);
    for (const k of ['utmSource', 'utmMedium', 'utmCampaign'] as const) {
      const v = p.get(k.replace(/[A-Z]/, (c) => `_${c.toLowerCase()}`));
      if (v) setValue(k, v.slice(0, 100));
    }
  }, [setValue]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await apiPost('/public/contact', values);
      setSent(true);
      toast.success('Thanks! We will reply within one business day.');
    } catch (err) {
      if (err instanceof ApiError) {
        Object.entries(err.fieldErrors).forEach(([k, m]) => setError(k as keyof ContactFormInput, { message: m }));
        toast.error(err.message);
      } else toast.error('Could not send your message. Please try again.');
    }
  });

  if (sent) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-success/30 bg-success/5 p-10 text-center" role="status">
        <CheckCircle2 className="size-12 text-success" />
        <h3 className="mt-4 text-xl font-bold">Message received</h3>
        <p className="mt-2 max-w-sm text-muted-foreground">Thank you for reaching out. A member of our team will reply within one business day.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4" aria-label="Contact form">
      {SITE_KEY && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?onload=tsrTurnstile" strategy="lazyOnload" onReady={() => window.turnstile?.render('#ts-widget', { sitekey: SITE_KEY, callback: (t) => setValue('turnstileToken', t) })} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="fullName" error={e.fullName?.message} required>
          <Input id="fullName" autoComplete="name" aria-invalid={!!e.fullName} {...register('fullName')} />
        </Field>
        <Field label="Work email" htmlFor="email" error={e.email?.message} required>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!e.email} {...register('email')} />
        </Field>
        <Field label="Phone" htmlFor="phone" error={e.phone?.message}>
          <Input id="phone" type="tel" autoComplete="tel" aria-invalid={!!e.phone} {...register('phone')} />
        </Field>
        <Field label="Company" htmlFor="company" error={e.company?.message}>
          <Input id="company" autoComplete="organization" {...register('company')} />
        </Field>
        {!compact && (
          <>
            <Field label="Service you're interested in" htmlFor="serviceInterest">
              <Select id="serviceInterest" {...register('serviceInterest')}>
                <option value="">Select a service</option>
                {services.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="Not sure yet">Not sure yet</option>
              </Select>
            </Field>
            <Field label="Monthly budget" htmlFor="budget">
              <Select id="budget" {...register('budget')}>
                <option value="">Prefer not to say</option>
                <option>Under ₹25,000 / $300</option>
                <option>₹25,000–₹1,00,000 / $300–$1,200</option>
                <option>₹1,00,000+ / $1,200+</option>
              </Select>
            </Field>
          </>
        )}
      </div>
      <Field label="How can we help?" htmlFor="message" error={e.message?.message} required>
        <Textarea id="message" rows={compact ? 3 : 5} aria-invalid={!!e.message} {...register('message')} />
      </Field>
      {/* Honeypot (hidden from humans and assistive tech) */}
      <div className="hidden" aria-hidden>
        <label>Leave this empty<input tabIndex={-1} autoComplete="off" {...register('companyWebsite2')} /></label>
      </div>
      {SITE_KEY && <div id="ts-widget" />}
      <Button type="submit" size="lg" loading={formState.isSubmitting} className="w-full sm:w-auto">
        Send message
      </Button>
      <p className="text-xs text-muted-foreground">By submitting, you agree to our privacy policy. We never share your details.</p>
    </form>
  );
}
