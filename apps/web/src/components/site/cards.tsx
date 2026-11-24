import { ArrowUpRight, Clock, Quote, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import type { CaseStudyCard, PortfolioCard, PostCard, ServiceCard, Testimonial } from '@/lib/types';
import { cn, formatDate, formatMoney } from '@/lib/utils';

const cardBase = 'group relative flex h-full flex-col rounded-2xl border border-border bg-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-xl hover:shadow-primary/5';

export function ServiceTile({ s, showPrice }: { s: ServiceCard; showPrice?: boolean }) {
  return (
    <Link href={`/services/${s.slug}`} className={cardBase}>
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary-strong ring-1 ring-primary/20 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-[-4deg]">
        <Icon name={s.icon} className="size-5" />
      </span>
      <h3 className="mt-5 text-lg font-bold">{s.name}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{s.shortDescription}</p>
      <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary-strong">
        {showPrice && s.startingPrice ? `From ${formatMoney(s.startingPrice, s.priceCurrency ?? 'INR')}` : 'Learn more'}
        <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </Link>
  );
}

function Cover({ src, alt, label }: { src: string | null; alt: string; label?: string }) {
  return (
    <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-navy-900">
      {src ? (
        <Image src={src} alt={alt} fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
      ) : (
        <div className="grid-pattern absolute inset-0 flex items-center justify-center">
          <span className="font-display text-sm font-bold uppercase tracking-widest text-primary/70">{label ?? 'The SEO Rush'}</span>
        </div>
      )}
    </div>
  );
}

export function PostTile({ p }: { p: PostCard }) {
  return (
    <Link href={`/blog/${p.slug}`} className={cn(cardBase, 'p-4')}>
      <Cover src={p.coverImageUrl} alt={p.title} label={p.category?.name} />
      <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          {p.category && <span className="font-semibold uppercase tracking-wide text-primary-strong">{p.category.name}</span>}
          <span>{formatDate(p.publishedAt)}</span>
          {p.readingMinutes && <span className="flex items-center gap-1"><Clock className="size-3" />{p.readingMinutes} min</span>}
        </div>
        <h3 className="mt-2 text-lg font-bold leading-snug group-hover:text-primary-strong">{p.title}</h3>
        {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.excerpt}</p>}
      </div>
    </Link>
  );
}

export function CaseStudyTile({ c }: { c: CaseStudyCard }) {
  return (
    <Link href={`/case-studies/${c.slug}`} className={cn(cardBase, 'p-4')}>
      <Cover src={c.coverImageUrl} alt={c.title} label={c.industry?.name} />
      <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
        {c.clientName && <p className="text-xs font-semibold uppercase tracking-wide text-primary-strong">{c.clientName}</p>}
        <h3 className="mt-1 text-lg font-bold leading-snug">{c.title}</h3>
        {c.summary && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{c.summary}</p>}
        {c.metrics && c.metrics.length > 0 && (
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4">
            {c.metrics.slice(0, 2).map((m) => (
              <div key={m.label}>
                <dt className="text-xs text-muted-foreground">{m.label}</dt>
                <dd className="font-display text-xl font-extrabold text-gradient">{m.value}</dd>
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
    <Link href={`/portfolio/${p.slug}`} className="group relative block overflow-hidden rounded-2xl border border-border bg-card">
      <Cover src={p.coverImageUrl} alt={p.title} label={p.service?.name} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-navy-950/95 via-navy-950/60 to-transparent p-5 pt-16 text-white">
        {p.service && <p className="text-xs font-semibold uppercase tracking-wide text-primary">{p.service.name}</p>}
        <h3 className="mt-1 text-lg font-bold">{p.title}</h3>
        {p.clientName && <p className="text-sm text-slate-300">{p.clientName}</p>}
      </div>
    </Link>
  );
}

export function TestimonialTile({ t }: { t: Testimonial }) {
  return (
    <figure className="flex h-full flex-col rounded-2xl border border-border bg-card p-6">
      <Quote className="size-7 text-primary" aria-hidden />
      {t.rating && (
        <div className="mt-3 flex gap-0.5" aria-label={`${t.rating} out of 5 stars`}>
          {Array.from({ length: 5 }, (_, i) => <Star key={i} className={cn('size-4', i < t.rating! ? 'fill-warning text-warning' : 'text-border')} aria-hidden />)}
        </div>
      )}
      <blockquote className="mt-3 flex-1 leading-relaxed">“{t.content}”</blockquote>
      <figcaption className="mt-5 border-t border-border pt-4 text-sm">
        <span className="font-semibold">{t.authorName}</span>
        {(t.authorTitle || t.company) && <span className="block text-muted-foreground">{[t.authorTitle, t.company].filter(Boolean).join(', ')}</span>}
      </figcaption>
    </figure>
  );
}
