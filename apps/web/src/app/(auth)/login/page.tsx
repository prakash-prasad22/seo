'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput, type SessionUser } from '@tsr/shared';
import { Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { ApiError, apiPost } from '@/lib/api-client';

const HOME: Record<string, string> = { STAFF: '/admin', CLIENT: '/client/dashboard', FREELANCER: '/freelancer/dashboard' };

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });
  const e = formState.errors;

  const onSubmit = handleSubmit(async (values) => {
    setError(null);
    try {
      const { user } = await apiPost<{ user: SessionUser }>('/auth/login', values);
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}`);
      const next = params.get('next');
      const home = HOME[user.userType] ?? '/';
      // Only follow same-site relative "next" targets that match the user's portal
      const safeNext = next && next.startsWith('/') && !next.startsWith('//') && next.startsWith(home.split('/').slice(0, 2).join('/')) ? next : home;
      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in right now.');
    }
  });

  return (
    <>
      <h1 className="text-3xl font-extrabold">Sign in</h1>
      <p className="mt-2 text-muted-foreground">Access your admin, client or freelancer dashboard.</p>
      {error && <div role="alert" className="mt-6 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>}
      <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
        <Field label="Email" htmlFor="email" error={e.email?.message}>
          <Input id="email" type="email" autoComplete="email" autoFocus aria-invalid={!!e.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={e.password?.message}>
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" aria-invalid={!!e.password} className="pr-10" {...register('password')} />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end text-sm"><Link href="/forgot-password" className="font-medium text-primary-strong hover:underline">Forgot password?</Link></div>
        <Button type="submit" size="lg" className="w-full" loading={formState.isSubmitting}>Sign in</Button>
      </form>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        New client? <Link href="/register" className="font-semibold text-primary-strong hover:underline">Create an account</Link>
        <span className="mx-2">·</span>
        Freelancer? <Link href="/join-as-freelancer" className="font-semibold text-primary-strong hover:underline">Apply to join</Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>;
}
