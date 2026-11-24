'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema } from '@tsr/shared';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { apiPost, errorMessage } from '@/lib/api-client';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<{ email: string }>({ resolver: zodResolver(forgotPasswordSchema) });
  const onSubmit = handleSubmit(async (v) => {
    try {
      await apiPost('/auth/forgot-password', v);
      setSent(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  });
  return (
    <>
      <h1 className="text-3xl font-extrabold">Reset your password</h1>
      {sent ? (
        <p role="status" className="mt-4 text-muted-foreground">If an account exists for that email, a reset link is on its way. The link expires in one hour.</p>
      ) : (
        <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <Field label="Email" htmlFor="email" error={formState.errors.email?.message}><Input id="email" type="email" autoComplete="email" {...register('email')} /></Field>
          <Button type="submit" className="w-full" size="lg" loading={formState.isSubmitting}>Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link href="/login" className="text-primary-strong hover:underline">Back to sign in</Link></p>
    </>
  );
}
