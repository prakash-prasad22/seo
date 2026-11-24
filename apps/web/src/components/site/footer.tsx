import { Mail, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import type { NavCategory } from './header';
import { Logo } from './header';

interface FooterProps {
  categories: NavCategory[];
  contact: Record<string, string>;
  social: Record<string, string>;
  locations: { slug: string; h1: string; city: { name: string } | null }[];
  orgName: string;
}

export function SiteFooter({ categories, contact, social, locations, orgName }: FooterProps) {
  const socials = Object.entries(social).filter(([, v]) => v?.startsWith('http'));
  return (
    <footer className="dark relative overflow-hidden bg-navy-950 text-slate-300">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-40" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Logo light />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
              A full-service digital marketing agency helping businesses in India and worldwide grow through SEO, paid media, content and conversion-focused websites.
            </p>
            <ul className="mt-6 space-y-2 text-sm">
              {contact.email && (
                <li className="flex items-center gap-2"><Mail className="size-4 text-primary" /><a href={`mailto:${contact.email}`} className="hover:text-white">{contact.email}</a></li>
              )}
              {contact.phone && (
                <li className="flex items-center gap-2"><Phone className="size-4 text-primary" /><a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:text-white">{contact.phone}</a></li>
              )}
              {contact.address && (
                <li className="flex items-start gap-2"><MapPin className="mt-0.5 size-4 text-primary" /><span>{contact.address}</span></li>
              )}
            </ul>
          </div>
          {categories.slice(0, 3).map((c) => (
            <div key={c.slug}>
              <p className="mb-3 text-sm font-semibold text-white">{c.name}</p>
              <ul className="space-y-2 text-sm">
                {c.services.slice(0, 6).map((s) => (
                  <li key={s.slug}><Link href={`/services/${s.slug}`} className="transition-colors hover:text-primary">{s.name}</Link></li>
                ))}
              </ul>
            </div>
          ))}
          <div>
            <p className="mb-3 text-sm font-semibold text-white">Company</p>
            <ul className="space-y-2 text-sm">
              {[['About', '/about'], ['Portfolio', '/portfolio'], ['Case studies', '/case-studies'], ['Pricing', '/pricing'], ['Blog', '/blog'], ['Careers', '/careers'], ['Contact', '/contact']].map(([l, h]) => (
                <li key={h}><Link href={h} className="transition-colors hover:text-primary">{l}</Link></li>
              ))}
            </ul>
          </div>
        </div>
        {locations.length > 0 && (
          <div className="mt-12 border-t border-white/10 pt-8">
            <p className="mb-3 text-sm font-semibold text-white">Locations we serve</p>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {locations.map((l) => (
                <li key={l.slug}><Link href={`/${l.slug}`} className="hover:text-primary">{l.city?.name ?? l.h1}</Link></li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {orgName}. All rights reserved.</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/privacy-policy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms-and-conditions" className="hover:text-white">Terms</Link>
            <Link href="/refund-policy" className="hover:text-white">Refund Policy</Link>
            <Link href="/join-as-freelancer" className="hover:text-white">Join as a freelancer</Link>
            {socials.map(([k, v]) => (
              <a key={k} href={v} target="_blank" rel="noopener noreferrer" className="capitalize hover:text-white">{k}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
