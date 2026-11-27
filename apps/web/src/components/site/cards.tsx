import { ArrowUpRight, Clock, Quote, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import type { CaseStudyCard, PortfolioCard, PostCard, ServiceCard, Testimonial } from '@/lib/types';
import { cn, formatDate, formatMoney } from '@/lib/utils';
import { Spotlight } from './effects';

const cardBase =
  'group gradient-border relative flex h-full flex-col rounded-3xl border border-border bg-card p-7 transition-all duration-500 hover:-translate-y-1.5 card-elevate hover-glow';

export function ServiceTile({ s, showPrice, index }: { s: ServiceCard; showPrice?: boolean; index?: number }) {
  return (
    <Spotlight className="h-full rounded-3xl">
      <Link href={`/services/${s.slug}`} className={cardBase}>
        <div className="flex items-start justify-between">
          <span className="relative flex size-12 items-center justify-center rounded-2xl bg-[image:var(--brand-gradient)] text-white shadow-lg shadow-primary/25 transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-[-8deg] group-hover:scale-110">
            <Icon name={s.icon} className="size-5" />
          </span>
          {index !== undefined && <span className="font-display text-sm font-semibold text-muted-foreground/60 tabular-nums">{String(index + 1).padStart(2, '0')}</span>}
        </div>
        <h3 className="mt-6 text-xl font-semibold">{s.name}</h3>
        <p className="mt-2.5 flex-1 text-sm leading-relaxed text-muted-foreground">{s.shortDescription}</p>
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-strong">
          {showPrice && s.startingPrice ? `From ${formatMoney(s.startingPrice, s.priceCurrency ?? 'INR')}` : 'Explore service'}
          <span className="flex size-7 items-center justify-center rounded-full border border-primary/30 transition-all duration-300 group-hover:translate-x-1 group-hover:border-transparent group-hover:bg-primary group-hover:text-white">
            <ArrowUpRight className="size-3.5" />
          </span>
        </span>
      </Link>
    </Spotlight>
  );
}

function Cover({ src, alt, label }: { src: string | null; alt: string; label?: string }) {
  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-navy-900">
      {src ? (
        <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]" />
      ) : (
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -left-10 -top-10 size-48 rounded-full bg-primary/40 blur-3xl transition-transform duration-700 group-hover:translate-x-10" />
          <div className="absolute -bottom-12 right-0 size-48 rounded-full bg-accent/50 blur-3xl transition-transform duration-700 group-hover:-translate-x-10" />
          <div className="grid-pattern absolute inset-0" />
          <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-semibold uppercase tracking-[0.25em] text-white/70">{label ?? 'The SEO Rush'}</span>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-navy-950/50 to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
    </div>
  );
}

export function PostTile({ p }: { p: PostCard }) {
  return (
    <Link href={`/blog/${p.slug}`} className={cn(cardBase, 'p-3')}>
      <Cover src={p.coverImageUrl} alt={p.title} label={p.category?.name} />
      <div className="flex flex-1 flex-col px-3 pb-3 pt-5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {p.category && <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary-strong">{p.category.name}</span>}
          <span>{formatDate(p.publishedAt)}</span>
          {p.readingMinutes && <span className="flex items-center gap-1"><Clock className="size-3" />{p.readingMinutes} min</span>}
        </div>
        <h3 className="mt-3 text-lg font-semibold leading-snug transition-colors group-hover:text-primary-strong">{p.title}</h3>
        {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>}
        <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-strong opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100">Read article <ArrowUpRight className="size-4" /></span>
      </div>
    </Link>
  );
}

export function CaseStudyTile({ c }: { c: CaseStudyCard }) {
  return (
    <Link href={`/case-studies/${c.slug}`} className={cn(cardBase, 'p-3')}>
      <Cover src={c.coverImageUrl} alt={c.title} label={c.industry?.name} />
      <div className="flex flex-1 flex-col px-3 pb-3 pt-5">
        {c.clientName && <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary-strong">{c.clientName}</p>}
        <h3 className="mt-1.5 text-lg font-semibold leading-snug">{c.title}</h3>
        {c.summary && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{c.summary}</p>}
        {c.metrics && c.metrics.length > 0 && (
          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-4">
            {c.metrics.slice(0, 2).map((m) => (
              <div key={m.label}>
                <dt className="text-xs text-muted-foreground">{m.label}</dt>
                <dd className="font-display text-2xl font-bold text-gradient-static">{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </Link>
  );
}

export function PortfolioTile({ p }: { p: PortfolioCard }) {
  return (
    <Link href={`/portfolio/${p.slug}`} className="group relative block overflow-hidden rounded-3xl border border-border bg-card shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-2xl">
      <Cover src={p.coverImageUrl} alt={p.title} label={p.service?.name} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950 via-navy-950/70 to-transparent p-6 pt-20 text-white">
        {p.service && <p className="text-xs font-semibold uppercase tracking-[0.15em] text-primary">{p.service.name}</p>}
        <h3 className="mt-1 flex items-center justify-between gap-2 text-lg font-semibold">
          {p.title}
          <ArrowUpRight className="size-5 -translate-x-2 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100" />
        </h3>
        {p.clientName && <p className="text-sm text-slate-300">{p.clientName}</p>}
      </div>
    </Link>
  );
}

export function TestimonialTile({ t }: { t: Testimonial }) {
  return (
    <figure className="gradient-border flex h-full flex-col rounded-3xl border border-border bg-card p-7 transition-all duration-500 hover:-translate-y-1 hover:shadow-xl">
      <Quote className="size-8 text-primary/60" aria-hidden />
      {t.rating && (
        <div className="mt-4 flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
          {Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn('size-4', i < t.rating! ? 'fill-warning text-warning' : 'text-border')} aria-hidden />)}
        </div>
      )}
      <blockquote className="mt-4 flex-1 text-[1.05rem] leading-relaxed">“{t.content}”</blockquote>
      <figcaption className="mt-6 flex items-center gap-3 border-t border-border pt-5 text-sm">
        <span className="flex size-10 items-center justify-center rounded-full bg-[image:var(--brand-gradient)] font-semibold text-white">{t.authorName.charAt(0)}</span>
        <span>
          <span className="block font-semibold">{t.authorName}</span>
          {(t.authorTitle || t.company) && <span className="block text-muted-foreground">{[t.authorTitle, t.company].filter(Boolean).join(', ')}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
