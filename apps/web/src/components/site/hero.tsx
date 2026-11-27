import { ArrowRight, Bell, CheckCircle2, Search, Sparkles, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
import { Aurora, Marquee } from './decor';
import { InView, Tilt } from './effects';
import { CountUp } from './motion';

interface HeroProps {
  content: {
    eyebrow?: string;
    heading?: string;
    subheading?: string;
    primaryCta?: { label: string; href: string };
    secondaryCta?: { label: string; href: string };
  };
  trust?: { items?: { label: string; value: number; suffix?: string }[]; badges?: string[] };
  services: { name: string; icon: string | null; slug: string }[];
}

/**
 * Split hero: copy + CTAs on the left, an animated (illustrative) growth
 * dashboard composition on the right. White canvas in light mode, ink in dark mode.
 */
export function Hero({ content, trust, services }: HeroProps) {
  const heading = content.heading ?? 'Rank higher. Convert better. Grow faster.';
  const [first, ...rest] = heading.split('. ');
  return (
    <section className="relative isolate overflow-hidden bg-background">
      <Aurora />
      <div className="grid-pattern grid-fade pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-16 px-4 pb-16 pt-32 sm:px-6 sm:pt-40 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:pb-24">
        <div className="text-center lg:text-left">
          {content.eyebrow && (
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 py-1 pl-1 pr-4 text-xs font-medium text-muted-foreground shadow-sm backdrop-blur animate-[fade-up_.6s_ease_both]">
              <span className="flex size-6 items-center justify-center rounded-full bg-[image:var(--brand-gradient)] text-white"><Sparkles className="size-3" /></span>
              {content.eyebrow}
            </p>
          )}
          <h1 className="mt-7 text-[2.6rem] font-bold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.1rem] animate-[fade-up_.7s_.08s_ease_both]">
            {rest.length ? (
              <>
                {first}. <span className="text-gradient">{rest.join('. ')}</span>
              </>
            ) : (
              heading
            )}
          </h1>
          {content.subheading && <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg lg:mx-0 animate-[fade-up_.7s_.16s_ease_both]">{content.subheading}</p>}
          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start animate-[fade-up_.7s_.24s_ease_both]">
            <Button asChild size="lg" className="w-full sm:w-auto">
              <Link href={content.primaryCta?.href ?? '/contact'}>{content.primaryCta?.label ?? 'Get a free consultation'} <ArrowRight /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
              <Link href={content.secondaryCta?.href ?? '/services'}>{content.secondaryCta?.label ?? 'Explore services'}</Link>
            </Button>
          </div>
          {!!trust?.badges?.length && (
            <ul className="mt-9 grid max-w-xl gap-x-6 gap-y-2.5 text-left text-sm text-muted-foreground sm:grid-cols-2 max-lg:mx-auto animate-[fade-up_.7s_.32s_ease_both]">
              {trust.badges.map((b) => (
                <li key={b} className="flex items-center gap-2"><CheckCircle2 className="size-4 shrink-0 text-primary" />{b}</li>
              ))}
            </ul>
          )}
          {!!trust?.items?.length && (
            <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-border pt-8 sm:grid-cols-4">
              {trust.items.map((s) => (
                <div key={s.label}>
                  <dd className="font-display text-3xl font-bold"><CountUp value={s.value} suffix={s.suffix} /></dd>
                  <dt className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Illustrative growth dashboard (decorative — no business figures) */}
        <div className="relative mx-auto w-full max-w-xl animate-[fade-up_.9s_.3s_ease_both]" aria-hidden>
          <div className="absolute inset-6 -z-10 rounded-[2.5rem] bg-[image:var(--brand-gradient)] opacity-25 blur-3xl" />
          <Tilt max={6}>
            <InView className="relative rounded-3xl border border-border bg-card/90 p-5 shadow-2xl shadow-primary/10 backdrop-blur-xl card-elevate">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Growth overview</p>
                  <p className="mt-0.5 font-display text-lg font-semibold">Visibility → Leads</p>
                </div>
                <span className="flex items-center gap-1 rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success"><TrendingUp className="size-3.5" />Trending up</span>
              </div>
              <svg viewBox="0 0 400 150" className="mt-4 h-40 w-full">
                <defs>
                  <linearGradient id="hv-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="rgb(var(--glow))" stopOpacity="0.28" /><stop offset="100%" stopColor="rgb(var(--glow))" stopOpacity="0" /></linearGradient>
                  <linearGradient id="hv-line" x1="0" x2="1"><stop offset="0%" stopColor="#6246ea" /><stop offset="100%" stopColor="#16b5f5" /></linearGradient>
                </defs>
                {[35, 75, 115].map((y) => <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="currentColor" strokeOpacity="0.07" />)}
                <path d="M0 130 C40 126 70 112 110 108 S170 92 210 80 S270 58 310 44 S370 18 400 12 L400 150 L0 150 Z" fill="url(#hv-area)" />
                <path d="M0 130 C40 126 70 112 110 108 S170 92 210 80 S270 58 310 44 S370 18 400 12" fill="none" stroke="url(#hv-line)" strokeWidth="3" strokeLinecap="round" className="chart-draw" />
                <path d="M0 138 C60 136 90 130 140 126 S220 116 260 110 S340 92 400 84" fill="none" stroke="#ff7a45" strokeOpacity="0.7" strokeWidth="2" strokeDasharray="5 6" />
              </svg>
              <div className="mt-2 grid grid-cols-3 gap-3">
                {[['Search', 72], ['Ads', 56], ['Social', 44]].map(([k, h], i) => (
                  <div key={k} className="rounded-2xl border border-border bg-muted/60 p-3">
                    <p className="text-[11px] font-medium text-muted-foreground">{k}</p>
                    <div className="mt-2 flex h-14 items-end gap-1.5">
                      {[0.45, 0.6, 0.75, 1].map((f, j) => (
                        <span key={j} className="chart-bar flex-1 rounded-t-md bg-[image:var(--brand-gradient)]" style={{ height: `${Number(h) * f}%`, animationDelay: `${0.4 + i * 0.15 + j * 0.08}s`, opacity: 0.55 + j * 0.15 }} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-right text-[10px] text-muted-foreground/70">Illustrative</p>
            </InView>
            <div className="absolute -left-6 top-24 hidden items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-xl animate-[float-slow_7s_ease-in-out_infinite] [transform:translateZ(40px)] sm:flex">
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Search className="size-4" /></span>
              <div><p className="text-xs font-semibold">Rankings improving</p><p className="text-[11px] text-muted-foreground">Search Console</p></div>
            </div>
            <div className="absolute -bottom-6 -right-4 hidden items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-xl animate-[float-slow_8s_ease-in-out_infinite] [animation-delay:-3s] [transform:translateZ(40px)] sm:flex">
              <span className="relative flex size-9 items-center justify-center rounded-xl bg-warm/15 text-warm"><Bell className="size-4" /><span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-warm animate-[pulse-ring_1.8s_infinite]" /></span>
              <div><p className="text-xs font-semibold">New enquiry received</p><p className="text-[11px] text-muted-foreground">via website form</p></div>
            </div>
          </Tilt>
        </div>
      </div>

      {services.length > 0 && (
        <div className="relative border-y border-border bg-muted/50 py-5">
          <Marquee>
            {services.map((s) => (
              <Link key={s.slug} href={`/services/${s.slug}`} className="flex items-center gap-2 whitespace-nowrap rounded-full border border-border bg-card px-4 py-2 text-sm text-muted-foreground shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:text-foreground">
                <Icon name={s.icon} className="size-4 text-primary" />
                {s.name}
              </Link>
            ))}
          </Marquee>
        </div>
      )}
    </section>
  );
}
