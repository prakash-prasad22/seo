'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { registerClientSchema, type RegisterClientInput } from '@tsr/shared';
import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Checkbox, Field, Input, Select } from '@/components/ui/form';
import { ApiError, apiPost } from '@/lib/api-client';
import { PasswordHints } from './password-hints';

export default function RegisterPage() {
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, watch, setError: setFieldError, formState } = useForm<RegisterClientInput>({
    resolver: zodResolver(registerClientSchema) as never,
    defaultValues: { countryCode: 'IN' },
    mode: 'onTouched',
  });
  const e = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      await apiPost('/auth/register', values);
      setDone(values.email);
    } catch (err) {
      if (err instanceof ApiError) {
        Object.entries(err.fieldErrors).forEach(([k, m]) => setFieldError(k as keyof RegisterClientInput, { message: m }));
        setError(err.message);
      } else setError('Registration failed. Please try again.');
    }
  });

  if (done) {
    return (
      <div className="text-center" role="status">
        <MailCheck className="mx-auto size-14 text-primary" />
        <h1 className="mt-4 text-2xl font-extrabold">Check your inbox</h1>
        <p className="mt-2 text-muted-foreground">If <b>{done}</b> can be registered, we've sent a verification link. Verify your email, then sign in.</p>
        <Button asChild className="mt-6"><Link href="/login">Go to sign in</Link></Button>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-3xl font-extrabold">Create a client account</h1>
      <p className="mt-2 text-muted-foreground">Track projects, reports and invoices in one place.</p>
      {error && <div role="alert" className="mt-6 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>}
      <form onSubmit={onSubmit} className="mt-8 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="fullName" error={e.fullName?.message} required><Input id="fullName" autoComplete="name" aria-invalid={!!e.fullName} {...register('fullName')} /></Field>
          <Field label="Phone" htmlFor="phone" error={e.phone?.message}><Input id="phone" type="tel" autoComplete="tel" {...register('phone')} /></Field>
        </div>
        <Field label="Work email" htmlFor="email" error={e.email?.message} required><Input id="email" type="email" autoComplete="email" aria-invalid={!!e.email} {...register('email')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Company name" htmlFor="companyName" error={e.companyName?.message} required><Input id="companyName" autoComplete="organization" aria-invalid={!!e.companyName} {...register('companyName')} /></Field>
          <Field label="Country" htmlFor="countryCode"><Select id="countryCode" {...register('countryCode')}><option value="IN">India</option><option value="AE">United Arab Emirates</option><option value="GB">United Kingdom</option><option value="US">United States</option><option value="AU">Australia</option><option value="CA">Canada</option><option value="SG">Singapore</option></Select></Field>
        </div>
        <Field label="Website" htmlFor="website" error={e.website?.message}><Input id="website" type="url" placeholder="https://" {...register('website')} /></Field>
        <Field label="Password" htmlFor="password" error={e.password?.message} required>
          <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!e.password} {...register('password')} />
          <PasswordHints value={watch('password') ?? ''} />
        </Field>
        <Checkbox label={<>I agree to the <Link href="/terms-and-conditions" className="underline">terms</Link> and <Link href="/privacy-policy" className="underline">privacy policy</Link>.</>} {...register('acceptTerms')} />
        {e.acceptTerms && <p className="text-xs text-danger">{e.acceptTerms.message}</p>}
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">Already registered? <Link href="/login" className="font-semibold text-primary-strong hover:underline">Sign in</Link></p>
    </>
  );
}
