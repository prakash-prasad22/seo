'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icon';
import { cn } from '@/lib/utils';

type Group = 'education' | 'health' | 'finance' | 'business';

/** Frontend copy + grouping keyed by industry slug (the public API returns name/slug/icon only). */
const META: Record<string, { group: Group; text: string }> = {
  schools: { group: 'education', text: 'Admissions enquiries, parent trust and local visibility for K-12 schools.' },
  'colleges-and-universities': { group: 'education', text: 'Programme pages, student recruitment campaigns and international reach.' },
  'education-and-coaching': { group: 'education', text: 'Batch launches, local search and lead funnels for coaching institutes.' },
  edtech: { group: 'education', text: 'App installs, course sign-ups and content-led organic growth.' },
  'healthcare-and-clinics': { group: 'health', text: 'Patient-friendly sites, local SEO and compliant ads for clinics and hospitals.' },
  fintech: { group: 'finance', text: 'Trust-first landing pages, product SEO and acquisition for fintech apps.' },
  'finance-and-insurance': { group: 'finance', text: 'Lead generation and authority content for banks, NBFCs and insurers.' },
  'real-estate': { group: 'business', text: 'Project launches, location pages and qualified buyer leads.' },
  'ecommerce-and-retail': { group: 'business', text: 'Product SEO, shopping ads and conversion-focused storefronts.' },
  'saas-and-technology': { group: 'business', text: 'Demand generation, product-led content and trial sign-ups.' },
  'hospitality-and-travel': { group: 'business', text: 'Direct bookings, reviews and destination content.' },
  'restaurants-and-food': { group: 'business', text: 'Google Business Profile, local reach and online orders.' },
  manufacturing: { group: 'business', text: 'B2B enquiries, export visibility and technical catalogues.' },
  'professional-services': { group: 'business', text: 'Authority building and steady enquiries for firms and consultants.' },
  startups: { group: 'business', text: 'Launch-ready websites, apps and early traction campaigns.' },
  automotive: { group: 'business', text: 'Showroom footfall, service bookings and local campaigns.' },
};

const TABS: { key: 'all' | Group; label: string }[] = [
  { key: 'all', label: 'All industries' },
  { key: 'education', label: 'Education' },
  { key: 'health', label: 'Healthcare' },
  { key: 'finance', label: 'Finance & Fintech' },
  { key: 'business', label: 'Business & Local' },
];

export function IndustriesGrid({ industries }: { industries: { name: string; slug: string; icon: string | null }[] }) {
  const [tab, setTab] = useState<'all' | Group>('all');
  const list = industries.filter((i) => tab === 'all' || (META[i.slug]?.group ?? 'business') === tab);
  return (
    <div>
      <div role="tablist" aria-label="Industry groups" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0">
        {TABS.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-all duration-300',
              tab === t.key ? 'border-transparent bg-foreground text-background shadow-lg' : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <ul key={tab} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((ind, i) => (
          <li key={ind.slug} className="animate-[fade-up_.45s_ease_both]" style={{ animationDelay: `${i * 35}ms` }}>
            <div className="group relative h-full overflow-hidden rounded-3xl border border-border bg-card p-6 transition-all duration-500 hover:-translate-y-1 hover-glow">
              <div className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-primary/10 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" aria-hidden />
              <span className="relative flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-all duration-500 group-hover:-rotate-6 group-hover:bg-[image:var(--brand-gradient)] group-hover:text-white group-hover:shadow-lg group-hover:shadow-primary/30">
                <Icon name={ind.icon} className="size-5" />
              </span>
              <h3 className="relative mt-5 font-semibold">{ind.name}</h3>
              <p className="relative mt-1.5 text-sm leading-relaxed text-muted-foreground">{META[ind.slug]?.text ?? 'Strategy, content and campaigns tailored to how your customers search.'}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Don&apos;t see your industry?{' '}
        <Link href="/contact" className="link-underline inline-flex items-center gap-1 pb-0.5 font-semibold text-primary-strong">Tell us about your business <ArrowRight className="size-4" /></Link>
      </p>
    </div>
  );
}
