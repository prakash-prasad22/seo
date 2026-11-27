'use client';

import { ArrowRight, ChevronDown, Menu, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CATEGORY_ICON, Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ThemeToggle } from './theme-toggle';

export interface NavCategory {
  name: string;
  slug: string;
  services: { name: string; slug: string; icon: string | null; shortDescription: string | null }[];
}

const LINKS = [
  { href: '/#industries', label: 'Industries' },
  { href: '/portfolio', label: 'Work' },
  { href: '/locations', label: 'Locations' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/blog', label: 'Insights' },
  { href: '/about', label: 'About' },
];

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5 font-display text-lg font-bold tracking-tight" aria-label="The SEO Rush home">
      <span className="relative flex size-9 items-center justify-center overflow-hidden rounded-xl bg-[image:var(--brand-gradient)] shadow-lg shadow-primary/25 transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-105">
        <svg viewBox="0 0 24 24" className="size-5 text-white" aria-hidden>
          <path d="M3 17l5-5 4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15 7h5v5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className={light ? 'text-white' : 'text-foreground'}>
        The SEO <span className="text-gradient-static">Rush</span>
      </span>
    </Link>
  );
}

const PORTAL: Record<string, string> = { STAFF: '/admin', CLIENT: '/client/dashboard', FREELANCER: '/freelancer/dashboard' };

/** Floating glass navbar — white glass in light mode, ink glass in dark mode. */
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
    const onScroll = () => setScrolled(window.scrollY > 16);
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
  const navLink = (isActive: boolean) =>
    cn('group relative rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground', isActive && 'text-foreground');
  const underline = (isActive: boolean) =>
    cn('absolute inset-x-4 -bottom-0.5 h-0.5 scale-x-0 rounded-full bg-[image:var(--brand-gradient)] transition-transform duration-300 group-hover:scale-x-100', isActive && 'scale-x-100');

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-4">
      <div
        className={cn(
          'relative mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 rounded-2xl border px-3 transition-all duration-500 sm:px-5',
          scrolled ? 'border-border bg-background/85 shadow-xl shadow-black/[0.06] backdrop-blur-xl backdrop-saturate-150 dark:shadow-black/40' : 'border-transparent',
        )}
      >
        <Logo />
        <nav aria-label="Main" className="hidden items-center lg:flex">
          <div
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
              className={cn(navLink(active('/services')), 'flex items-center gap-1')}
            >
              Services <ChevronDown className={cn('size-4 transition-transform duration-300', servicesOpen && 'rotate-180')} aria-hidden />
              <span className={underline(active('/services'))} />
            </button>
            <div className={cn('absolute left-1/2 top-full w-[min(72rem,94vw)] -translate-x-1/2 pt-4 transition-all duration-300', servicesOpen ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-2 opacity-0')}>
              <div className="relative overflow-hidden rounded-3xl border border-border bg-background/95 p-6 shadow-2xl shadow-black/10 backdrop-blur-xl dark:shadow-black/60">
                <div className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-primary/10 blur-3xl" aria-hidden />
                <div className="relative grid grid-cols-3 gap-6 xl:grid-cols-5">
                  {categories.map((c) => (
                    <div key={c.slug}>
                      <p className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-strong">
                        <span className="flex size-6 items-center justify-center rounded-md bg-primary/10"><Icon name={CATEGORY_ICON[c.slug]} className="size-3.5" /></span>
                        {c.name}
                      </p>
                      <ul className="space-y-0.5">
                        {c.services.map((s) => (
                          <li key={s.slug}>
                            <Link href={`/services/${s.slug}`} className="group/item flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-all hover:translate-x-1 hover:bg-muted hover:text-foreground">
                              <Icon name={s.icon} className="size-3.5 text-primary/70 transition-colors group-hover/item:text-primary" />
                              {s.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <div className="relative mt-5 flex items-center justify-between rounded-2xl bg-muted px-4 py-3 text-sm">
                  <span className="text-muted-foreground">Not sure where to start? Get a free growth audit.</span>
                  <Link href="/services" className="group/all flex items-center gap-1 font-semibold text-primary-strong">
                    All services <ArrowRight className="size-4 transition-transform group-hover/all:translate-x-1" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={navLink(active(l.href))} aria-current={active(l.href) ? 'page' : undefined}>
              {l.label}
              <span className={underline(active(l.href))} />
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          <Link href={signedIn?.href ?? '/login'} className="rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            {signedIn ? 'Dashboard' : 'Log in'}
          </Link>
          <Button asChild size="sm" className="h-9 rounded-full px-4">
            <Link href="/contact">Free consultation <ArrowRight /></Link>
          </Button>
        </div>
        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? 'Close menu' : 'Open menu'} className="inline-flex size-9 items-center justify-center rounded-lg border border-border">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div id="mobile-nav" className="fixed inset-x-0 bottom-0 top-[4.5rem] z-40 overflow-y-auto bg-background/97 px-5 pb-10 pt-4 backdrop-blur-xl lg:hidden">
          <details className="group border-b border-border py-2" open>
            <summary className="flex cursor-pointer list-none items-center justify-between py-2 font-semibold">
              Services <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
            </summary>
            <div className="grid gap-4 pb-3 pt-1 sm:grid-cols-2">
              {categories.map((c) => (
                <div key={c.slug}>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-strong">{c.name}</p>
                  {c.services.map((s) => (
                    <Link key={s.slug} href={`/services/${s.slug}`} className="block rounded-md py-1.5 text-sm text-muted-foreground">
                      {s.name}
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </details>
          {[...LINKS, { href: '/careers', label: 'Careers' }].map((l) => (
            <Link key={l.href} href={l.href} className="block border-b border-border py-3 font-medium">
              {l.label}
            </Link>
          ))}
          <div className="mt-6 grid gap-3">
            <Button asChild size="lg"><Link href="/contact">Free consultation</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href={signedIn?.href ?? '/login'}>{signedIn ? 'Dashboard' : 'Log in'}</Link></Button>
          </div>
        </div>
      )}
    </header>
  );
}
