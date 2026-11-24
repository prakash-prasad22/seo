import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { breadcrumbLd } from '@/lib/seo';
import { cn } from '@/lib/utils';

export function JsonLd({ data }: { data: unknown }) {
  // JSON.stringify escapes quotes; additionally escape "<" to prevent </script> injection
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export function Breadcrumbs({ items, light }: { items: { name: string; path: string }[]; light?: boolean }) {
  const all = [{ name: 'Home', path: '/' }, ...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className={cn('text-sm', light ? 'text-slate-400' : 'text-muted-foreground')}>
        <ol className="flex flex-wrap items-center gap-1">
          {all.map((it, i) => (
            <li key={it.path} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
              {i === all.length - 1 ? (
                <span aria-current="page" className={light ? 'text-slate-200' : 'text-foreground'}>{it.name}</span>
              ) : (
                <Link href={it.path} className="hover:text-primary">{it.name}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbLd(all)} />
    </>
  );
}

export function Section({ id, className, children, dark }: { id?: string; className?: string; children: React.ReactNode; dark?: boolean }) {
  return (
    <section id={id} className={cn('relative py-20 sm:py-24', dark && 'dark bg-navy-950 text-foreground', className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">{children}</div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, center, className }: { eyebrow?: string; title: string; description?: string | null; center?: boolean; className?: string }) {
  return (
    <div className={cn('mb-12 max-w-2xl', center && 'mx-auto text-center', className)}>
      {eyebrow && <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-primary-strong">{eyebrow}</p>}
      <h2 className="text-3xl font-extrabold sm:text-4xl">{title}</h2>
      {description && <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{description}</p>}
    </div>
  );
}

export function PageHero({ eyebrow, title, description, crumbs, children }: { eyebrow?: string; title: string; description?: string | null; crumbs?: { name: string; path: string }[]; children?: React.ReactNode }) {
  return (
    <section className="dark animated-gradient relative overflow-hidden text-foreground">
      <div className="grid-pattern pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <div className="glow-orb pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-primary/40" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 lg:px-8">
        {crumbs && <Breadcrumbs items={crumbs} light />}
        {eyebrow && <p className="mt-8 text-sm font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>}
        <h1 className={cn('max-w-4xl text-4xl font-extrabold leading-tight text-white sm:text-5xl', eyebrow ? 'mt-3' : 'mt-8')}>{title}</h1>
        {description && <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-300">{description}</p>}
        {children}
      </div>
    </section>
  );
}

export function Prose({ html, className }: { html: string; className?: string }) {
  return <div className={cn('prose-tsr', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
