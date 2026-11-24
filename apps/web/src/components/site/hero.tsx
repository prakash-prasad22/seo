import { ArrowRight, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui/button';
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

/** Premium hero: animated gradient, abstract growth visual, CMS-driven copy, verified-only stats. */
export function Hero({ content, trust, services }: HeroProps) {
  const heading = content.heading ?? 'Rank higher. Convert better. Grow faster.';
  const [first, ...rest] = heading.split('. ');
  return (
    <section className="dark animated-gradient relative isolate overflow-hidden text-foreground">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_center,black_40%,transparent_75%)]" aria-hidden />
      <div className="glow-orb pointer-events-none absolute -left-24 top-10 size-96 rounded-full bg-primary/40" aria-hidden />
      <div className="glow-orb pointer-events-none absolute -right-32 bottom-0 size-[28rem] rounded-full bg-accent/40 [animation-delay:-4s]" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-16 sm:px-6 sm:pt-24 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pb-28">
        <div>
          {content.eyebrow && (
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              <span className="size-1.5 animate-pulse rounded-full bg-primary" />
              {content.eyebrow}
            </p>
          )}
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] text-white sm:text-5xl lg:text-6xl">
            {rest.length ? (
              <>
                {first}. <span className="text-gradient">{rest.join('. ')}</span>
              </>
            ) : (
              heading
            )}
          </h1>
          {content.subheading && <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-300">{content.subheading}</p>}
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href={content.primaryCta?.href ?? '/contact'}>
                {content.primaryCta?.label ?? 'Get a free consultation'} <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="glass">
              <Link href={content.secondaryCta?.href ?? '/services'}>{content.secondaryCta?.label ?? 'Explore services'}</Link>
            </Button>
          </div>
          {!!trust?.badges?.length && (
            <ul className="mt-9 grid gap-x-6 gap-y-2 text-sm text-slate-300 sm:grid-cols-2">
              {trust.badges.map((b) => (
                <li key={b} className="flex items-center gap-2"><CheckCircle2 className="size-4 text-primary" />{b}</li>
              ))}
            </ul>
          )}
          {!!trust?.items?.length && (
            <dl className="mt-10 grid grid-cols-2 gap-6 border-t border-white/10 pt-8 sm:grid-cols-4">
              {trust.items.map((s) => (
                <div key={s.label}>
                  <dd className="font-display text-3xl font-extrabold text-white"><CountUp value={s.value} suffix={s.suffix} /></dd>
                  <dt className="mt-1 text-xs uppercase tracking-wide text-slate-400">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}
        </div>

        {/* Abstract digital-growth visual (decorative) */}
        <div className="relative mx-auto w-full max-w-md lg:max-w-none" aria-hidden>
          <div className="relative rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl backdrop-blur-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Organic growth</span>
              <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-emerald-400">Trending up</span>
            </div>
            <svg viewBox="0 0 320 150" className="mt-4 w-full">
              <defs>
                <linearGradient id="hero-area" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#00C2FF" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#00C2FF" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="hero-line" x1="0" x2="1">
                  <stop offset="0%" stopColor="#6366F1" />
                  <stop offset="100%" stopColor="#00C2FF" />
                </linearGradient>
              </defs>
              {[30, 60, 90, 120].map((y) => <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="rgba(255,255,255,0.06)" />)}
              <path d="M0 130 C40 125 60 110 90 108 S140 90 170 80 S220 60 250 40 S300 18 320 12 L320 150 L0 150 Z" fill="url(#hero-area)" />
              <path d="M0 130 C40 125 60 110 90 108 S140 90 170 80 S220 60 250 40 S300 18 320 12" fill="none" stroke="url(#hero-line)" strokeWidth="3" strokeLinecap="round" className="[stroke-dasharray:600] [stroke-dashoffset:600] animate-[dash_2.4s_ease-out_forwards]" />
              <circle cx="320" cy="12" r="5" fill="#00C2FF" className="animate-pulse" />
            </svg>
            <div className="mt-5 grid grid-cols-3 gap-3">
              {['Visibility', 'Traffic', 'Leads'].map((k, i) => (
                <div key={k} className="rounded-xl border border-white/10 bg-navy-950/60 p-3">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-accent to-primary" style={{ width: `${55 + i * 15}%` }} />
                  </div>
                  <p className="mt-2 text-xs text-slate-400">{k}</p>
                </div>
              ))}
            </div>
          </div>
          {/* Floating service indicators */}
          <div className="absolute -left-4 -top-6 hidden rotate-[-6deg] animate-[float-slow_7s_ease-in-out_infinite] sm:block">
            <ServiceChip s={services[0]} />
          </div>
          <div className="absolute -bottom-6 -right-2 hidden rotate-[5deg] animate-[float-slow_8s_ease-in-out_infinite] [animation-delay:-3s] sm:block">
            <ServiceChip s={services[6] ?? services[1]} />
          </div>
          <div className="absolute -right-6 top-1/3 hidden animate-[float-slow_9s_ease-in-out_infinite] [animation-delay:-5s] lg:block">
            <ServiceChip s={services[13] ?? services[2]} />
          </div>
        </div>
      </div>
      <style>{`@keyframes dash { to { stroke-dashoffset: 0; } }`}</style>
    </section>
  );
}

function ServiceChip({ s }: { s?: { name: string; icon: string | null } }) {
  if (!s) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-navy-900/90 px-3 py-2 text-sm font-medium text-white shadow-xl backdrop-blur">
      <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary"><Icon name={s.icon} className="size-4" /></span>
      {s.name}
    </div>
  );
}
