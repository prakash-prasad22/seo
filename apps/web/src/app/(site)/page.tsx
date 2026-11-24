import { ArrowRight, MapPin } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { CaseStudyTile, PortfolioTile, PostTile, ServiceTile, TestimonialTile } from '@/components/site/cards';
import { ContactForm } from '@/components/site/contact-form';
import { Hero } from '@/components/site/hero';
import { Reveal } from '@/components/site/motion';
import { JsonLd, Section, SectionHeading } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { Accordion } from '@/components/ui/overlays';
import { publicApi } from '@/lib/api-server';
import { buildMetadata, faqLd } from '@/lib/seo';
import type { HomeData } from '@/lib/types';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const home = await publicApi<HomeData>('/home', { tags: ['pages'] });
  return buildMetadata({
    title: home?.seo?.title ?? 'The SEO Rush — Digital Marketing Agency for SEO, Ads & Web',
    description: home?.seo?.description ?? 'SEO, Google & Meta Ads, social media, content and web development for businesses in India and worldwide.',
    path: '/',
    canonicalUrl: home?.seo?.canonicalUrl,
    image: home?.seo?.ogImageUrl,
  });
}

export default async function HomePage() {
  const home = await publicApi<HomeData>('/home', { tags: ['pages', 'services', 'blog', 'portfolio', 'case-studies', 'testimonials', 'faqs', 'locations'] });
  if (!home) {
    return (
      <Section>
        <SectionHeading title="We'll be right back" description="Our website content is temporarily unavailable. Please refresh in a moment." center />
      </Section>
    );
  }
  const s = home.sections;
  const why = s.why?.content;
  const steps = s.process?.content;
  const cta = s.cta?.content;

  return (
    <>
      <Hero content={s.hero?.content ?? {}} trust={s.trust?.content} services={home.services} />

      {/* Services */}
      <Section id="services">
        <SectionHeading eyebrow="What we do" title="Full-funnel digital marketing services" description="One accountable team for search, paid media, content, creative and development — planned together, measured together." />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {home.services.slice(0, 8).map((svc, i) => (
            <Reveal key={svc.slug} delay={(i % 4) * 70}><ServiceTile s={svc} /></Reveal>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Button asChild variant="outline"><Link href="/services">View all {home.services.length} services <ArrowRight /></Link></Button>
        </div>
      </Section>

      {/* Why choose us */}
      {why && (
        <Section dark className="overflow-hidden">
          <div className="grid-pattern pointer-events-none absolute inset-0 opacity-40" aria-hidden />
          <div className="relative grid gap-12 lg:grid-cols-[1fr_1.4fr]">
            <SectionHeading eyebrow="Why The SEO Rush" title={why.heading ?? 'Why choose us'} description="We believe great marketing is built on honesty, craft and measurable outcomes." className="mb-0" />
            <div className="grid gap-5 sm:grid-cols-2">
              {(why.items ?? []).map((it: { icon: string; title: string; text: string }, i: number) => (
                <Reveal key={it.title} delay={i * 80}>
                  <div className="h-full rounded-2xl border border-border bg-card/60 p-6 transition-colors hover:border-primary/60">
                    <Icon name={it.icon} className="size-6 text-primary" />
                    <h3 className="mt-4 font-bold text-white">{it.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{it.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </Section>
      )}

      {/* Portfolio */}
      {home.portfolio.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Portfolio" title="Recent work" />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {home.portfolio.map((p, i) => <Reveal key={p.slug} delay={i * 60}><PortfolioTile p={p} /></Reveal>)}
          </div>
        </Section>
      )}

      {/* Case studies */}
      {home.caseStudies.length > 0 && (
        <Section className="bg-muted/50">
          <SectionHeading eyebrow="Case studies" title="Results we can document" description="Every case study is verified with the client before publication." />
          <div className="grid gap-5 md:grid-cols-3">
            {home.caseStudies.map((c) => <CaseStudyTile key={c.slug} c={c} />)}
          </div>
        </Section>
      )}

      {/* Industries */}
      {home.industries.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Industries" title="Industries we serve" center />
          <div className="flex flex-wrap justify-center gap-3">
            {home.industries.map((ind) => (
              <span key={ind.slug} className="group inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary/60">
                <Icon name={ind.icon} className="size-4 text-primary transition-transform group-hover:scale-110" />
                {ind.name}
              </span>
            ))}
          </div>
        </Section>
      )}

      {/* Process */}
      {steps && (
        <Section className="bg-muted/50">
          <SectionHeading eyebrow="Process" title={steps.heading ?? 'How we work'} center />
          <ol className="relative grid gap-6 md:grid-cols-5">
            <div className="absolute left-0 right-0 top-6 hidden h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent md:block" aria-hidden />
            {(steps.steps ?? []).map((st: { title: string; text: string }, i: number) => (
              <Reveal as="li" key={st.title} delay={i * 90} className="relative text-center">
                <span className="relative mx-auto flex size-12 items-center justify-center rounded-full border border-primary/40 bg-background font-display text-lg font-extrabold text-primary-strong shadow-sm">{i + 1}</span>
                <h3 className="mt-4 font-bold">{st.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{st.text}</p>
              </Reveal>
            ))}
          </ol>
        </Section>
      )}

      {/* Testimonials — only verified, consented testimonials are ever returned by the API */}
      {home.testimonials.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Testimonials" title="What our clients say" center />
          <div className="grid gap-5 md:grid-cols-3">
            {home.testimonials.map((t) => <TestimonialTile key={t.authorName + t.content.slice(0, 10)} t={t} />)}
          </div>
        </Section>
      )}

      {/* Location coverage */}
      <Section dark>
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <SectionHeading eyebrow="Coverage" title="Serving businesses across India and worldwide" description="We work remotely with clients in Indian cities and international markets including the UAE and the UK." className="mb-0" />
          <div>
            {home.locations.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {home.locations.map((l) => (
                  <li key={l.slug}>
                    <Link href={`/${l.slug}`} className="flex items-center gap-2 rounded-xl border border-border bg-card/60 px-4 py-3 text-sm font-medium text-white transition-colors hover:border-primary">
                      <MapPin className="size-4 text-primary" /> {l.city?.name ?? l.h1}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">Location pages are being prepared and will appear here once reviewed.</p>
            )}
            <Link href="/locations" className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">All locations <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </Section>

      {/* Blog */}
      {home.posts.length > 0 && (
        <Section>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading eyebrow="Insights" title="Latest from the blog" />
            <Link href="/blog" className="mb-12 text-sm font-semibold text-primary-strong hover:underline">All articles →</Link>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {home.posts.map((p) => <PostTile key={p.slug} p={p} />)}
          </div>
        </Section>
      )}

      {/* FAQ */}
      {home.faqs.length > 0 && (
        <Section className="bg-muted/50">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.5fr]">
            <SectionHeading eyebrow="FAQ" title="Frequently asked questions" description="Can't find what you're looking for? Send us a message." />
            <Accordion items={home.faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
          </div>
          <JsonLd data={faqLd(home.faqs)} />
        </Section>
      )}

      {/* Contact */}
      <Section id="contact">
        <div className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Contact" title={cta?.heading ?? 'Ready to grow your business online?'} description={cta?.text ?? 'Tell us about your goals. We will reply within one business day with next steps.'} />
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
            <ContactForm services={home.services.map((x) => x.name)} formKey="home" />
          </div>
        </div>
      </Section>
    </>
  );
}
