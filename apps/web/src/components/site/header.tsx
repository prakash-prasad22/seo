'use client';

import { ChevronDown, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

export interface NavCategory {
  name: string;
  slug: string;
  services: { name: string; slug: string; icon: string | null; shortDescription: string | null }[];
}

const LINKS = [
  { href: '/locations', label: 'Locations' },
  { href: '/portfolio', label: 'Portfolio' },
  { href: '/case-studies', label: 'Case Studies' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/blog', label: 'Blog' },
  { href: '/about', label: 'About' },
];

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2 font-display text-lg font-extrabold tracking-tight" aria-label="The SEO Rush home">
      <span className="relative flex size-8 items-center justify-center overflow-hidden rounded-lg bg-navy-950 ring-1 ring-primary/40">
        <svg viewBox="0 0 24 24" className="size-5 text-primary transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden>
          <path d="M3 17l5-5 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15 7h5v5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={light ? 'text-white' : ''}>
        The SEO <span className="text-primary">Rush</span>
      </span>
    </Link>
  );
}

const PORTAL: Record<string, string> = { STAFF: '/admin', CLIENT: '/client/dashboard', FREELANCER: '/freelancer/dashboard' };

export function SiteHeader({ categories }: { categories: NavCategory[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  // Session is detected client-side so public pages stay statically cacheable (ISR)
  const [signedIn, setSignedIn] = useState<{ href: string } | null>(null);
  useEffect(() => {
    if (!document.cookie.includes('tsr_csrf')) return;
    fetch('/api/v1/auth/me', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { user?: { userType: string } | null } | null) => j?.user && setSignedIn({ href: PORTAL[j.user.userType] ?? '/' }))
      .catch(() => undefined);
  }, []);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    setOpen(false);
    setServicesOpen(false);
  }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className={cn('sticky top-0 z-40 w-full border-b transition-all duration-300', scrolled ? 'border-border bg-background/85 shadow-sm backdrop-blur-lg' : 'border-transparent bg-background/60 backdrop-blur')}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          <div
            className="relative"
            onMouseEnter={() => {
              clearTimeout(closeTimer.current);
              setServicesOpen(true);
            }}
            onMouseLeave={() => (closeTimer.current = setTimeout(() => setServicesOpen(false), 150))}
          >
            <button
              type="button"
              aria-expanded={servicesOpen}
              aria-haspopup="true"
              onClick={() => setServicesOpen((v) => !v)}
              onKeyDown={(e) => e.key === 'Escape' && setServicesOpen(false)}
              className={cn('relative flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-primary-strong', active('/services') && 'text-primary-strong')}
            >
              Services <ChevronDown className={cn('size-4 transition-transform duration-200', servicesOpen && 'rotate-180')} aria-hidden />
              {active('/services') && <span className="absolute inset-x-3 -bottom-[1px] h-0.5 rounded bg-primary" />}
            </button>
            <div className={cn('absolute left-1/2 top-full w-[min(56rem,90vw)] -translate-x-1/2 pt-3 transition-all duration-200', servicesOpen ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-1 opacity-0')}>
              <div className="grid grid-cols-2 gap-6 rounded-2xl border border-border bg-card p-6 shadow-2xl xl:grid-cols-4">
                {categories.map((c) => (
                  <div key={c.slug}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{c.name}</p>
                    <ul className="space-y-0.5">
                      {c.services.map((s) => (
                        <li key={s.slug}>
                          <Link href={`/services/${s.slug}`} className="group flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-muted hover:text-primary-strong">
                            <Icon name={s.icon} className="size-4 text-primary transition-transform group-hover:scale-110" />
                            {s.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <div className="col-span-full flex items-center justify-between border-t border-border pt-4 text-sm">
                  <span className="text-muted-foreground">Not sure what you need?</span>
                  <Link href="/services" className="font-semibold text-primary-strong hover:underline">
                    View all services →
                  </Link>
                </div>
              </div>
            </div>
          </div>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={cn('relative rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:text-primary-strong', active(l.href) && 'text-primary-strong')} aria-current={active(l.href) ? 'page' : undefined}>
              {l.label}
              {active(l.href) && <span className="absolute inset-x-3 -bottom-[1px] h-0.5 rounded bg-primary" />}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          {signedIn ? (
            <Button asChild variant="outline" size="sm"><Link href={signedIn.href}>Dashboard</Link></Button>
          ) : (
            <Button asChild variant="ghost" size="sm"><Link href="/login">Log in</Link></Button>
          )}
          <Button asChild size="sm"><Link href="/contact">Free consultation</Link></Button>
        </div>
        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? 'Close menu' : 'Open menu'} className="inline-flex size-9 items-center justify-center rounded-lg border border-border">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-nav" className="fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto bg-background px-4 pb-10 pt-4 lg:hidden">
          <details className="group border-b border-border py-2" open>
            <summary className="flex cursor-pointer list-none items-center justify-between py-2 font-semibold">
              Services <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid gap-4 pb-3 pt-1 sm:grid-cols-2">
              {categories.map((c) => (
                <div key={c.slug}>
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{c.name}</p>
                  {c.services.map((s) => (
                    <Link key={s.slug} href={`/services/${s.slug}`} className="block rounded-md py-1.5 text-sm">
                      {s.name}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </details>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="block border-b border-border py-3 font-medium">
              {l.label}
            </Link>
          ))}
          <Link href="/careers" className="block border-b border-border py-3 font-medium">Careers</Link>
          <div className="mt-6 grid gap-3">
            <Button asChild size="lg"><Link href="/contact">Free consultation</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href={signedIn?.href ?? '/login'}>{signedIn ? 'Dashboard' : 'Log in'}</Link></Button>
          </div>
        </div>
      )}
    </header>
  );
}
