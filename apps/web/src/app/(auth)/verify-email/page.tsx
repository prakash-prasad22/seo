'use client';

import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiPost, errorMessage } from '@/lib/api-client';

function Verify() {
  const token = useSearchParams().get('token') ?? '';
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    if (!token) return (setState('error'), setMessage('Missing verification token.'));
    apiPost('/auth/verify-email', { token })
      .then(() => setState('ok'))
      .catch((e) => (setState('error'), setMessage(errorMessage(e))));
  }, [token]);
  return (
    <div className="text-center" role="status" aria-live="polite">
      {state === 'loading' && <Loader2 className="mx-auto size-12 animate-spin text-primary" />}
      {state === 'ok' && (
        <>
          <CheckCircle2 className="mx-auto size-14 text-success" />
          <h1 className="mt-4 text-2xl font-extrabold">Email verified</h1>
          <p className="mt-2 text-muted-foreground">Your account is active. Sign in to continue.</p>
          <Button asChild className="mt-6"><Link href="/login">Sign in</Link></Button>
        </>
      )}
      {state === 'error' && (
        <>
          <XCircle className="mx-auto size-14 text-danger" />
          <h1 className="mt-4 text-2xl font-extrabold">Verification failed</h1>
          <p className="mt-2 text-muted-foreground">{message} Sign in to request a new link.</p>
          <Button asChild className="mt-6"><Link href="/login">Sign in</Link></Button>
        </>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return <Suspense><Verify /></Suspense>;
}
