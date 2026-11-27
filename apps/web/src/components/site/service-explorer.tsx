'use client';

import { ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { CATEGORY_ICON, CATEGORY_LABEL, Icon } from '@/components/icon';
import type { ServiceCard } from '@/lib/types';
import { cn, formatMoney } from '@/lib/utils';

export interface ExplorerCategory {
  name: string;
  slug: string;
  description: string | null;
  services: ServiceCard[];
}

/**
 * Category tabs (SEO / Web / Apps / ...). Selecting one opens its sub-services
 * inside the panel. Vertical tab rail on desktop, horizontal scroller on mobile.
 */
export function ServiceExplorer({ categories, showPrice }: { categories: ExplorerCategory[]; showPrice?: boolean }) {
  const cats = categories.filter((c) => c.services.length > 0);
  const [active, setActive] = useState(cats[0]?.slug);
  const current = cats.find((c) => c.slug === active) ?? cats[0];
  if (!current) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-[19rem_1fr]">
      <div role="tablist" aria-label="Service categories" aria-orientation="vertical" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0 lg:pb-0">
        {cats.map((c, i) => {
          const on = c.slug === current.slug;
          return (
            <button
              key={c.slug}
              role="tab"
              id={`tab-${c.slug}`}
              aria-selected={on}
              aria-controls={`panel-${c.slug}`}
              onClick={() => setActive(c.slug)}
              className={cn(
                'group relative flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition-all duration-300 lg:w-full',
                on ? 'border-transparent bg-[image:var(--brand-gradient)] text-white shadow-xl shadow-primary/25' : 'border-border bg-card hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5',
              )}
            >
              <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors', on ? 'bg-white/20' : 'bg-primary/10 text-primary group-hover:bg-primary/15')}>
                <Icon name={CATEGORY_ICON[c.slug] ?? 'Sparkles'} className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block whitespace-nowrap font-semibold">{CATEGORY_LABEL[c.slug] ?? c.name}</span>
                <span className={cn('block text-xs', on ? 'text-white/80' : 'text-muted-foreground')}>{c.services.length} services</span>
              </span>
              <span className={cn('hidden font-display text-xs font-semibold tabular-nums lg:block', on ? 'text-white/70' : 'text-muted-foreground/60')}>{String(i + 1).padStart(2, '0')}</span>
            </button>
          );
        })}
      </div>

      <div
        key={current.slug}
        role="tabpanel"
        id={`panel-${current.slug}`}
        aria-labelledby={`tab-${current.slug}`}
        className="animate-tab-in relative overflow-hidden rounded-[2rem] border border-border bg-card p-6 shadow-xl shadow-primary/5 sm:p-8"
      >
        <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" aria-hidden />
        <div className="relative flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-strong">{current.name}</p>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">{current.description ?? `Specialist ${current.name.toLowerCase()} services, planned and reported in one place.`}</p>
          </div>
          <Link href={`/services#${current.slug}`} className="link-underline inline-flex shrink-0 items-center gap-1 pb-0.5 text-sm font-semibold text-primary-strong">
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        <ul className="relative mt-6 grid gap-3 sm:grid-cols-2">
          {current.services.map((s, i) => (
            <li key={s.slug} className="animate-[fade-up_.45s_ease_both]" style={{ animationDelay: `${i * 50}ms` }}>
              <Link href={`/services/${s.slug}`} className="group flex h-full gap-4 rounded-2xl border border-border bg-background/60 p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:bg-card hover:shadow-lg hover:shadow-primary/10">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-[image:var(--brand-gradient)] group-hover:text-white group-hover:shadow-md group-hover:shadow-primary/30">
                  <Icon name={s.icon} className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2 font-semibold">
                    {s.name}
                    <ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                  </span>
                  {s.shortDescription && <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{s.shortDescription}</span>}
                  {showPrice && s.startingPrice && <span className="mt-2 block text-xs font-semibold text-primary-strong">From {formatMoney(s.startingPrice, s.priceCurrency ?? 'INR')}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
