import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import type { NavCategory } from './header';
import { Logo } from './header';

interface FooterProps {
  categories: NavCategory[];
  contact: Record<string, string>;
  social: Record<string, string>;
  locations: { slug: string; h1: string; city: { name: string } | null }[];
  orgName: string;
}

const linkCls = 'link-underline pb-0.5 text-muted-foreground transition-colors hover:text-foreground';

export function SiteFooter({ categories, contact, social, locations, orgName }: FooterProps) {
  const socials = Object.entries(social).filter(([, v]) => v?.startsWith('http'));
  return (
    <footer className="relative isolate overflow-hidden border-t border-border bg-muted">
      <div className="pointer-events-none absolute -left-40 top-0 size-[36rem] rounded-full bg-primary/10 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -right-40 bottom-0 size-[36rem] rounded-full bg-accent/10 blur-3xl" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 border-b border-border pb-14 md:flex-row md:items-center">
          <h2 className="max-w-xl text-3xl font-bold leading-tight sm:text-4xl">
            Let&apos;s build your next <span className="text-gradient">growth chapter.</span>
          </h2>
          <Button asChild size="lg"><Link href="/contact">Start a project <ArrowUpRight /></Link></Button>
        </div>
        <div className="grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted-foreground">
              A full-service digital agency for SEO, web and app development, performance marketing and content, helping businesses, schools and colleges grow in India and worldwide.
            </p>
            <ul className="mt-6 space-y-2.5 text-sm">
              {contact.email && <li className="flex items-center gap-2.5"><Mail className="size-4 text-primary" /><a href={`mailto:${contact.email}`} className={linkCls}>{contact.email}</a></li>}
              {contact.phone && <li className="flex items-center gap-2.5"><Phone className="size-4 text-primary" /><a href={`tel:${contact.phone.replace(/\s/g, '')}`} className={linkCls}>{contact.phone}</a></li>}
              {contact.address && <li className="flex items-start gap-2.5"><MapPin className="mt-0.5 size-4 text-primary" /><span className="text-muted-foreground">{contact.address}</span></li>}
            </ul>
          </div>
          {categories.slice(0, 3).map((c) => (
            <div key={c.slug}>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em]">{c.name}</p>
              <ul className="space-y-2.5 text-sm">
                {c.services.slice(0, 6).map((s) => <li key={s.slug}><Link href={`/services/${s.slug}`} className={linkCls}>{s.name}</Link></li>)}
              </ul>
            </div>
          ))}
          <div>
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em]">Company</p>
            <ul className="space-y-2.5 text-sm">
              {[['About', '/about'], ['Industries', '/#industries'], ['Portfolio', '/portfolio'], ['Case studies', '/case-studies'], ['Pricing', '/pricing'], ['Blog', '/blog'], ['Careers', '/careers'], ['Contact', '/contact']].map(([l, h]) => (
                <li key={h}><Link href={h} className={linkCls}>{l}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        {locations.length > 0 && (
          <div className="border-t border-border py-8">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em]">Locations we serve</p>
            <ul className="flex flex-wrap gap-2 text-sm">
              {locations.map((l) => (
                <li key={l.slug}><Link href={`/${l.slug}`} className="rounded-full border border-border bg-card px-3 py-1 text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">{l.city?.name ?? l.h1}</Link></li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-col gap-4 border-t border-border py-6 text-xs text-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {orgName}. All rights reserved.</p>
          <div className="flex flex-wrap gap-5">
            <Link href="/privacy-policy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms-and-conditions" className="hover:text-foreground">Terms</Link>
            <Link href="/refund-policy" className="hover:text-foreground">Refunds</Link>
            <Link href="/join-as-freelancer" className="hover:text-foreground">Join as a freelancer</Link>
            {socials.map(([k, v]) => <a key={k} href={v} target="_blank" rel="noopener noreferrer" className="capitalize hover:text-foreground">{k}</a>)}
          </div>
        </div>
      </div>
      <p aria-hidden className="pointer-events-none select-none whitespace-nowrap text-center font-display text-[12.5vw] font-bold leading-[0.85] tracking-tighter text-transparent [-webkit-text-stroke:1px_rgba(var(--glow),0.18)] [mask-image:linear-gradient(180deg,black_20%,transparent)]">
        THE SEO RUSH
      </p>
    </footer>
  );
}
