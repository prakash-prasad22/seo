import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { breadcrumbLd } from '@/lib/seo';
import { cn } from '@/lib/utils';
import { Aurora } from './decor';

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
    <section id={id} className={cn('relative py-24 sm:py-32', dark && 'isolate overflow-hidden border-y border-border bg-muted', className)}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">{children}</div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, center, className }: { eyebrow?: string; title: string; description?: string | null; center?: boolean; className?: string }) {
  // Words wrapped in *asterisks* in the title are rendered with the brand gradient
  const parts = title.split(/(\*[^*]+\*)/g);
  return (
    <div className={cn('mb-14 max-w-2xl', center && 'mx-auto text-center', className)}>
      {eyebrow && <p className="eyebrow mb-5"><span className="size-1.5 rounded-full bg-warm" />{eyebrow}</p>}
      <h2 className="text-3xl font-bold leading-[1.1] sm:text-[2.75rem]">
        {parts.map((p, i) => (p.startsWith('*') ? <span key={i} className="text-gradient-static">{p.slice(1, -1)}</span> : p))}
      </h2>
      {description && <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{description}</p>}
    </div>
  );
}

export function PageHero({ eyebrow, title, description, crumbs, children }: { eyebrow?: string; title: string; description?: string | null; crumbs?: { name: string; path: string }[]; children?: React.ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-border bg-background">
      <Aurora intensity={0.8} />
      <div className="grid-pattern grid-fade pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-32 sm:px-6 sm:pb-24 sm:pt-36 lg:px-8">
        {crumbs && <Breadcrumbs items={crumbs} />}
        {eyebrow && <p className="eyebrow mt-8"><span className="size-1.5 rounded-full bg-warm" />{eyebrow}</p>}
        <h1 className={cn('max-w-4xl text-4xl font-bold leading-[1.05] sm:text-6xl', eyebrow ? 'mt-5' : 'mt-8')}>{title}</h1>
        {description && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">{description}</p>}
        {children}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" aria-hidden />
    </section>
  );
}

export function Prose({ html, className }: { html: string; className?: string }) {
  return <div className={cn('prose-tsr', className)} dangerouslySetInnerHTML={{ __html: html }} />;
}
