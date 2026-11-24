import Link from 'next/link';
import { Logo } from '@/components/site/header';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Page not found', robots: { index: false } };

export default function NotFound() {
  return (
    <main id="main" className="dark animated-gradient relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 text-center text-foreground">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="relative">
        <Logo light />
        <p className="mt-10 font-display text-8xl font-extrabold text-gradient">404</p>
        <h1 className="mt-4 text-2xl font-bold text-white">This page has gone off the map</h1>
        <p className="mx-auto mt-3 max-w-md text-slate-300">The page you're looking for doesn't exist or has moved. Let's get you back on track.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button asChild><Link href="/">Back to home</Link></Button>
          <Button asChild variant="glass"><Link href="/services">Browse services</Link></Button>
          <Button asChild variant="glass"><Link href="/contact">Contact us</Link></Button>
        </div>
      </div>
    </main>
  );
}
