'use client';

import { passwordSchema } from '@tsr/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { apiPost, errorMessage } from '@/lib/api-client';
import { PasswordHints } from '../register/password-hints';

function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const check = passwordSchema.safeParse(password);
    if (!check.success) return setError(check.error.issues[0].message);
    if (password !== confirm) return setError('Passwords do not match');
    setBusy(true);
    setError(null);
    try {
      await apiPost('/auth/reset-password', { token, password });
      setDone(true);
      toast.success('Password updated');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!token) return <p className="text-danger">This link is missing its token. Request a new reset email.</p>;
  if (done) return (<div role="status"><h1 className="text-2xl font-extrabold">Password set</h1><p className="mt-2 text-muted-foreground">You can now sign in with your new password. Other sessions were signed out.</p><Button asChild className="mt-6"><Link href="/login">Sign in</Link></Button></div>);
  return (
    <>
      <h1 className="text-3xl font-extrabold">Choose a new password</h1>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        {error && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
        <Field label="New password" htmlFor="password"><Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /><PasswordHints value={password} /></Field>
        <Field label="Confirm password" htmlFor="confirm"><Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        <Button type="submit" className="w-full" size="lg" loading={busy}>Update password</Button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetForm /></Suspense>;
}
