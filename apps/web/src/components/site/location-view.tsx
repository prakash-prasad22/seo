import { ArrowRight, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { ServiceTile, TestimonialTile } from '@/components/site/cards';
import { ContactForm } from '@/components/site/contact-form';
import { JsonLd, PageHero, Prose, Section, SectionHeading } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { Accordion } from '@/components/ui/overlays';
import { renderMarkdown } from '@/lib/markdown';
import { faqLd, serviceLd } from '@/lib/seo';
import type { LocationPage } from '@/lib/types';

/**
 * Location landing page. Uses Service + BreadcrumbList (+ optional FAQPage) schema.
 * Deliberately NOT LocalBusiness: we never claim a physical office we don't have.
 */
export function LocationView({ loc, preview }: { loc: LocationPage; preview?: boolean }) {
  const place = loc.city?.name ?? loc.state?.name ?? loc.country.name;
  const areaServed = loc.schemaSettings?.areaServed ?? [loc.city?.name, loc.state?.name, loc.country.name].filter(Boolean).join(', ');
  return (
    <>
      {preview && (
        <div className="sticky top-0 z-50 bg-warning px-4 py-2 text-center text-sm font-semibold text-navy-950">
          Preview — status: {loc.status} · {loc.robotsIndex ? 'indexable' : 'noindex'} · not visible to the public until published
        </div>
      )}
      <PageHero eyebrow={`Serving ${place}`} title={loc.h1} description={loc.heroDescription} crumbs={[{ name: 'Locations', path: '/locations' }, { name: place, path: `/${loc.slug}` }]}>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href="#enquire">Get a free consultation <ArrowRight /></Link></Button>
          <Button asChild size="lg" variant="glass"><Link href="/services">Our services</Link></Button>
        </div>
      </PageHero>

      {loc.introduction && (
        <Section>
          <Prose html={renderMarkdown(loc.introduction)} className="mx-auto max-w-3xl" />
        </Section>
      )}

      {loc.localChallenges && (
        <Section className="bg-muted/50">
          <div className="mx-auto max-w-3xl">
            <SectionHeading eyebrow="Local context" title={`Marketing challenges for businesses in ${place}`} />
            <Prose html={renderMarkdown(loc.localChallenges)} />
          </div>
        </Section>
      )}

      {loc.services.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Services" title={`How we help businesses in ${place}`} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {loc.services.map((s) => <ServiceTile key={s.slug} s={{ ...s, shortDescription: s.customDescription ?? s.shortDescription }} />)}
          </div>
        </Section>
      )}

      {loc.industryInfo && (
        <Section className="bg-muted/50">
          <div className="mx-auto max-w-3xl">
            <SectionHeading eyebrow="Industries" title={`Industries we support in ${place}`} />
            <Prose html={renderMarkdown(loc.industryInfo)} />
          </div>
        </Section>
      )}

      {loc.caseStudies.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Proof" title="Relevant case studies" />
          <ul className="grid gap-4 md:grid-cols-2">
            {loc.caseStudies.map((c) => (
              <li key={c.slug}>
                <Link href={`/case-studies/${c.slug}`} className="block rounded-2xl border border-border bg-card p-6 hover:border-primary">
                  <h3 className="font-bold">{c.title}</h3>
                  {c.summary && <p className="mt-2 text-sm text-muted-foreground">{c.summary}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {loc.testimonials.length > 0 && (
        <Section className="bg-muted/50">
          <SectionHeading eyebrow="Testimonials" title="What clients say" />
          <div className="grid gap-5 md:grid-cols-3">{loc.testimonials.map((t) => <TestimonialTile key={t.authorName} t={t} />)}</div>
        </Section>
      )}

      {loc.faqs.length > 0 && (
        <Section>
          <div className="mx-auto max-w-3xl">
            <SectionHeading eyebrow="FAQ" title={`Questions from businesses in ${place}`} center />
            <Accordion items={loc.faqs} />
          </div>
          {loc.schemaSettings?.includeFaqSchema !== false && <JsonLd data={faqLd(loc.faqs)} />}
        </Section>
      )}

      {loc.links.length > 0 && (
        <Section className="py-12 sm:py-14">
          <h2 className="mb-4 text-lg font-bold">Related pages</h2>
          <ul className="flex flex-wrap gap-3">
            {loc.links.map((l) => (
              <li key={l.url}><Link href={l.url} className="inline-flex items-center gap-1 rounded-full border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary-strong"><CheckCircle2 className="size-4 text-primary" />{l.label}</Link></li>
            ))}
          </ul>
        </Section>
      )}

      <Section id="enquire" dark>
        <div className="grid gap-12 lg:grid-cols-2">
          <SectionHeading eyebrow="Get started" title={loc.cta.title ?? `Grow your business in ${place}`} description={loc.cta.text ?? 'Tell us about your goals and we will send a tailored plan.'} />
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <ContactForm services={loc.services.map((s) => s.name)} formKey="location" />
          </div>
        </div>
      </Section>
      <JsonLd data={serviceLd({ name: loc.primaryKeyword, serviceType: loc.schemaSettings?.serviceType ?? 'Digital marketing', description: loc.metaDescription, path: `/${loc.slug}`, areaServed })} />
    </>
  );
}
