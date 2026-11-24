import { CheckCircle2, MinusCircle } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero, Section, SectionHeading } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { Accordion } from '@/components/ui/overlays';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import { cn, formatMoney, humanize } from '@/lib/utils';

export const revalidate = 300;
export const metadata: Metadata = buildMetadata({ title: 'Pricing', description: 'Transparent pricing for SEO, paid media and web services. Every engagement starts with a free consultation.', path: '/pricing' });

type Plan = { name: string; slug: string; description: string | null; price: string; currencyCode: string; billingPeriod: string; isFeatured: boolean; service: { name: string; slug: string } | null; features: { label: string; isIncluded: boolean }[] };

export default async function PricingPage() {
  const plans = (await publicApi<Plan[]>('/pricing', { tags: ['pricing'] })) ?? [];
  const faqs = (await publicApi<{ question: string; answer: string }[]>('/faqs/pricing', { tags: ['faqs'] })) ?? [];
  return (
    <>
      <PageHero eyebrow="Pricing" title="Simple, transparent pricing" description="Plans scale with your goals. Every engagement starts with a free consultation and a written scope." crumbs={[{ name: 'Pricing', path: '/pricing' }]} />
      <Section>
        {plans.length ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((p) => (
              <div key={p.slug} className={cn('relative flex flex-col rounded-2xl border bg-card p-8 transition-all hover:-translate-y-1', p.isFeatured ? 'border-primary shadow-2xl shadow-primary/10' : 'border-border')}>
                {p.isFeatured && <span className="absolute -top-3 left-8 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">Most popular</span>}
                <h2 className="text-xl font-bold">{p.name}</h2>
                {p.service && <p className="text-sm text-muted-foreground">{p.service.name}</p>}
                <p className="mt-5 font-display text-4xl font-extrabold">{formatMoney(p.price, p.currencyCode)}</p>
                <p className="text-sm text-muted-foreground">{humanize(p.billingPeriod)}</p>
                {p.description && <p className="mt-4 text-sm text-muted-foreground">{p.description}</p>}
                <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                  {p.features.map((f) => (
                    <li key={f.label} className={cn('flex gap-2', !f.isIncluded && 'text-muted-foreground line-through')}>
                      {f.isIncluded ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : <MinusCircle className="size-4 shrink-0" />}
                      {f.label}
                    </li>
                  ))}
                </ul>
                <Button asChild className="mt-8" variant={p.isFeatured ? 'primary' : 'outline'}><Link href="/contact">Get started</Link></Button>
              </div>
            ))}
          </div>
        ) : (
          <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-10 text-center">
            <h2 className="text-2xl font-bold">Custom quotes for every business</h2>
            <p className="mt-3 text-muted-foreground">Pricing depends on your goals, competition and scope. Tell us what you need and we'll send a clear proposal — usually within two business days.</p>
            <Button asChild size="lg" className="mt-6"><Link href="/contact">Request a quote</Link></Button>
          </div>
        )}
      </Section>
      {faqs.length > 0 && (
        <Section className="bg-muted/50">
          <div className="mx-auto max-w-3xl">
            <SectionHeading title="Pricing questions" center />
            <Accordion items={faqs} />
          </div>
        </Section>
      )}
    </>
  );
}
