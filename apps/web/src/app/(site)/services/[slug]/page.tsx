import { CheckCircle2 } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/icon';
import { CaseStudyTile, ServiceTile } from '@/components/site/cards';
import { ContactForm } from '@/components/site/contact-form';
import { JsonLd, PageHero, Prose, Section, SectionHeading } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { Accordion } from '@/components/ui/overlays';
import { publicApi } from '@/lib/api-server';
import { renderMarkdown } from '@/lib/markdown';
import { buildMetadata, faqLd, serviceLd } from '@/lib/seo';
import type { CaseStudyCard, Faq, ServiceCard } from '@/lib/types';
import { formatMoney, humanize } from '@/lib/utils';

export const revalidate = 300;
export const dynamicParams = true;
export async function generateStaticParams() {
  const cats = await publicApi<{ services: ServiceCard[] }[]>('/services', { tags: ['services'] });
  return (cats ?? []).flatMap((c) => c.services.map((s) => ({ slug: s.slug })));
}

interface ServiceDetail extends ServiceCard {
  description: string | null; seoTitle: string | null; metaDescription: string | null; canonicalUrl: string | null; robotsIndex: boolean; heroImageUrl: string | null;
  category: { name: string; slug: string } | null;
  features: { title: string; description: string | null; icon: string | null }[];
  faqs: Faq[];
  pricingPlans: { name: string; slug: string; description: string | null; price: string; currencyCode: string; billingPeriod: string; isFeatured: boolean; features: { label: string; isIncluded: boolean }[] }[];
  caseStudies: CaseStudyCard[];
  related: ServiceCard[];
}

type Props = { params: Promise<{ slug: string }> };
const load = (slug: string) => publicApi<ServiceDetail>(`/services/${slug}`, { tags: ['services', `service:${slug}`] });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) return {};
  return buildMetadata({ title: s.seoTitle ?? `${s.name} Services`, description: s.metaDescription ?? s.shortDescription, path: `/services/${slug}`, canonicalUrl: s.canonicalUrl, noindex: !s.robotsIndex, image: s.heroImageUrl });
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const s = await load(slug);
  if (!s) notFound();
  return (
    <>
      <PageHero eyebrow={s.category?.name} title={s.name} description={s.shortDescription} crumbs={[{ name: 'Services', path: '/services' }, { name: s.name, path: `/services/${slug}` }]}>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href="#enquire">Get a proposal</Link></Button>
          {s.startingPrice && <span className="inline-flex items-center rounded-lg border border-border px-4 text-sm text-muted-foreground">From {formatMoney(s.startingPrice, s.priceCurrency ?? 'INR')}</span>}
        </div>
      </PageHero>

      {s.features.length > 0 && (
        <Section>
          <SectionHeading eyebrow="What's included" title={`How our ${s.name} service works`} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {s.features.map((f) => (
              <div key={f.title} className="group gradient-border rounded-3xl border border-border bg-card p-7 transition-all duration-500 hover:-translate-y-1.5 hover-glow">
                <span className="flex size-12 items-center justify-center rounded-2xl bg-[image:var(--brand-gradient)] text-white shadow-lg shadow-primary/25 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110"><Icon name={f.icon} className="size-5" /></span>
                <h3 className="mt-5 text-lg font-semibold">{f.title}</h3>
                {f.description && <p className="mt-2 text-sm text-muted-foreground">{f.description}</p>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {s.description && (
        <Section className="bg-muted/50">
          <Prose html={renderMarkdown(s.description)} className="mx-auto max-w-3xl" />
        </Section>
      )}

      {s.pricingPlans.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Pricing" title="Plans" center />
          <div className="grid gap-5 md:grid-cols-3">
            {s.pricingPlans.map((p) => (
              <div key={p.slug} className={`rounded-2xl border bg-card p-6 ${p.isFeatured ? 'border-primary shadow-xl shadow-primary/10' : 'border-border'}`}>
                <h3 className="font-bold">{p.name}</h3>
                <p className="mt-3 font-display text-3xl font-extrabold">{formatMoney(p.price, p.currencyCode)}<span className="text-sm font-medium text-muted-foreground"> / {humanize(p.billingPeriod)}</span></p>
                <ul className="mt-5 space-y-2 text-sm">
                  {p.features.map((f) => <li key={f.label} className="flex gap-2"><CheckCircle2 className="size-4 shrink-0 text-success" />{f.label}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      )}

      {s.caseStudies.length > 0 && (
        <Section className="bg-muted/50">
          <SectionHeading eyebrow="Proof" title="Related case studies" />
          <div className="grid gap-5 md:grid-cols-3">{s.caseStudies.map((c) => <CaseStudyTile key={c.slug} c={c} />)}</div>
        </Section>
      )}

      {s.faqs.length > 0 && (
        <Section>
          <div className="mx-auto max-w-3xl">
            <SectionHeading eyebrow="FAQ" title={`${s.name} — common questions`} center />
            <Accordion items={s.faqs} />
          </div>
          <JsonLd data={faqLd(s.faqs)} />
        </Section>
      )}

      <Section id="enquire" dark>
        <div className="grid gap-12 lg:grid-cols-2">
          <SectionHeading eyebrow="Get started" title={`Talk to us about ${s.name}`} description="Share a few details and we'll come back with a tailored plan." />
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8"><ContactForm services={[s.name]} defaultService={s.name} formKey="service" /></div>
        </div>
      </Section>

      {s.related.length > 0 && (
        <Section>
          <SectionHeading title="Related services" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{s.related.map((r) => <ServiceTile key={r.slug} s={r} />)}</div>
        </Section>
      )}
      <JsonLd data={serviceLd({ name: s.name, description: s.metaDescription ?? s.shortDescription, path: `/services/${slug}` })} />
    </>
  );
}
