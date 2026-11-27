import { ArrowRight, ArrowUpRight, BookOpenCheck, GraduationCap, MapPin, MessageCircle, Phone, School, Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { CaseStudyTile, PortfolioTile, PostTile, TestimonialTile } from '@/components/site/cards';
import { ContactForm } from '@/components/site/contact-form';
import { Aurora, Marquee } from '@/components/site/decor';
import { Spotlight } from '@/components/site/effects';
import { GrowthVisual } from '@/components/site/growth-visual';
import { Hero } from '@/components/site/hero';
import { IndustriesGrid } from '@/components/site/industries';
import { Reveal } from '@/components/site/motion';
import { JsonLd, Section, SectionHeading } from '@/components/site/primitives';
import { type ExplorerCategory, ServiceExplorer } from '@/components/site/service-explorer';
import { Button } from '@/components/ui/button';
import { Accordion } from '@/components/ui/overlays';
import { publicApi } from '@/lib/api-server';
import { buildMetadata, faqLd } from '@/lib/seo';
import type { HomeData, SiteData } from '@/lib/types';

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const home = await publicApi<HomeData>('/home', { tags: ['pages'] });
  return buildMetadata({
    title: home?.seo?.title ?? 'The SEO Rush — SEO, Web & App Development Agency',
    description: home?.seo?.description ?? 'SEO, web development, app development, performance marketing and content for businesses, schools and colleges in India and worldwide.',
    path: '/',
    canonicalUrl: home?.seo?.canonicalUrl,
    image: home?.seo?.ogImageUrl,
  });
}

const PROBLEMS = [
  { icon: 'Search', title: 'Not showing up on Google', text: 'Customers search for what you offer every day. We fix the technical, content and local gaps keeping you off page one.' },
  { icon: 'Code', title: 'A website that does not convert', text: 'Slow, dated or confusing sites leak enquiries. We design and build fast, clear sites with obvious next steps.' },
  { icon: 'Target', title: 'Ad spend without clear returns', text: 'We restructure campaigns around conversion tracking, so every rupee is tied to a lead, sale or admission.' },
  { icon: 'Smartphone', title: 'No app or a hard-to-use one', text: 'From MVP to app-store launch, we build Android, iOS and cross-platform apps people actually keep using.' },
];

const TOOLS = ['Google Search Console', 'Google Analytics 4', 'Google Ads', 'Meta Ads', 'Ahrefs', 'Semrush', 'Screaming Frog', 'Looker Studio', 'WordPress', 'Shopify', 'Next.js', 'React Native', 'Flutter', 'Figma', 'HubSpot'];

const EDU = [
  { icon: School, title: 'Schools', text: 'Admission-season campaigns, Google Business Profile and parent-friendly websites.' },
  { icon: GraduationCap, title: 'Colleges & universities', text: 'Course pages that rank, student-recruitment ads and enquiry tracking.' },
  { icon: BookOpenCheck, title: 'Coaching & EdTech', text: 'Batch launches, lead funnels, app installs and content that builds trust.' },
];

export default async function HomePage() {
  const [home, cats, site] = await Promise.all([
    publicApi<HomeData>('/home', { tags: ['pages', 'services', 'blog', 'portfolio', 'case-studies', 'testimonials', 'faqs', 'locations'] }),
    publicApi<ExplorerCategory[]>('/services', { tags: ['services'] }),
    publicApi<SiteData>('/site', { tags: ['services', 'locations'] }),
  ]);
  if (!home) {
    return (
      <Section className="pt-40">
        <SectionHeading title="We'll be right back" description="Our website content is temporarily unavailable. Please refresh in a moment." center />
      </Section>
    );
  }
  const s = home.sections;
  const why = s.why?.content;
  const steps = s.process?.content;
  const cta = s.cta?.content;
  const contact = site?.contact ?? {};
  const phone = contact.phone;
  const whatsapp = contact.whatsapp;

  return (
    <>
      <Hero content={s.hero?.content ?? {}} trust={s.trust?.content} services={home.services} />

      {/* Service explorer — click a category to open its services */}
      <Section id="services">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <SectionHeading eyebrow="What we do" title="SEO, web and apps, *under one roof*" description="Pick a category to see exactly what's inside. Every service is planned, delivered and reported from one accountable team." className="mb-0" />
          <Button asChild variant="outline" className="self-start lg:self-auto"><Link href="/services">All {home.services.length} services <ArrowRight /></Link></Button>
        </div>
        <div className="mt-12">
          <ServiceExplorer categories={cats ?? []} />
        </div>
      </Section>

      {/* Problems we solve */}
      <Section className="bg-muted">
        <SectionHeading eyebrow="Problems we solve" title="Sound *familiar?*" description="Most growth problems fall into a handful of patterns. Here's how we fix them." center />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PROBLEMS.map((p, i) => (
            <Reveal key={p.title} delay={i * 80}>
              <Spotlight className="h-full rounded-3xl">
                <div className="group gradient-border relative h-full rounded-3xl border border-border bg-card p-7 transition-all duration-500 hover:-translate-y-1.5 hover-glow">
                  <div className="flex items-start justify-between">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-[image:var(--brand-gradient)] text-white shadow-lg shadow-primary/25 transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110"><Icon name={p.icon} className="size-5" /></span>
                    <span className="font-display text-3xl font-bold text-muted-foreground/15 transition-colors group-hover:text-primary/25">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-semibold">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
                </div>
              </Spotlight>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Measurable growth + why us */}
      <Section>
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Why The SEO Rush" title={why?.heading ?? 'Growth you can *see and measure*'} description="Strategy, execution and reporting in one place. You see every task, report and invoice in your own client dashboard." className="mb-8" />
            {why?.items?.length ? (
              <ul className="grid gap-4 sm:grid-cols-2">
                {why.items.map((it: { icon: string; title: string; text: string }) => (
                  <li key={it.title} className="group flex gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-all duration-300 group-hover:bg-[image:var(--brand-gradient)] group-hover:text-white"><Icon name={it.icon} className="size-5" /></span>
                    <span>
                      <span className="block font-semibold">{it.title}</span>
                      <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{it.text}</span>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <Button asChild size="lg" className="mt-10"><Link href="/about">How we work <ArrowRight /></Link></Button>
          </div>
          <GrowthVisual />
        </div>
      </Section>

      {/* Industries */}
      {home.industries.length > 0 && (
        <Section id="industries" className="scroll-mt-20 bg-muted">
          <SectionHeading eyebrow="Industries" title="Built for businesses *like yours*" description="From local clinics and schools to fintech and SaaS: strategy shaped around how your customers search and decide." center />
          <IndustriesGrid industries={home.industries} />
        </Section>
      )}

      {/* Education spotlight */}
      <section className="px-3 py-20 sm:px-6 sm:py-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] border border-border bg-card p-8 shadow-xl shadow-primary/5 sm:p-12">
          <Aurora intensity={0.5} />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <p className="eyebrow"><GraduationCap className="size-3" />For schools &amp; colleges</p>
              <h2 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">Fill every seat with <span className="text-gradient">digital admissions</span></h2>
              <p className="mt-4 text-muted-foreground">We work with local schools, colleges and coaching institutes to reach parents and students where they search, then make enquiring easy.</p>
              <Button asChild className="mt-8"><Link href="/contact">Plan your admission campaign <ArrowRight /></Link></Button>
            </div>
            <ul className="grid gap-4 sm:grid-cols-3">
              {EDU.map(({ icon: I, title, text }, i) => (
                <Reveal as="li" key={title} delay={i * 90}>
                  <div className="group h-full rounded-3xl border border-border bg-background/70 p-6 backdrop-blur transition-all duration-500 hover:-translate-y-1 hover-glow">
                    <span className="flex size-11 items-center justify-center rounded-xl bg-warm/15 text-warm transition-transform duration-500 group-hover:scale-110"><I className="size-5" /></span>
                    <h3 className="mt-5 font-semibold">{title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Portfolio */}
      {home.portfolio.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Selected work" title="Recent *projects*" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {home.portfolio.map((p, i) => <Reveal key={p.slug} delay={i * 70}><PortfolioTile p={p} /></Reveal>)}
          </div>
        </Section>
      )}

      {/* Case studies */}
      {home.caseStudies.length > 0 && (
        <Section className="bg-muted">
          <SectionHeading eyebrow="Case studies" title="Results we can *document*" description="Every case study is verified with the client before publication." />
          <div className="grid gap-6 md:grid-cols-3">{home.caseStudies.map((c) => <CaseStudyTile key={c.slug} c={c} />)}</div>
        </Section>
      )}

      {/* Process */}
      {steps && (
        <Section className="bg-muted">
          <SectionHeading eyebrow="Process" title={steps.heading ?? 'How we *work*'} description="A clear, repeatable process, with full visibility at every step in your client dashboard." center />
          <ol className="relative grid gap-6 md:grid-cols-5">
            <div className="absolute left-[10%] right-[10%] top-7 hidden h-px bg-gradient-to-r from-primary/0 via-primary/50 to-accent/0 md:block" aria-hidden />
            {(steps.steps ?? []).map((st: { title: string; text: string }, i: number) => (
              <Reveal as="li" key={st.title} delay={i * 110} className="group relative text-center">
                <span className="relative mx-auto flex size-14 items-center justify-center rounded-2xl border border-border bg-card font-display text-lg font-bold text-primary-strong shadow-lg transition-all duration-500 group-hover:-translate-y-1 group-hover:border-transparent group-hover:bg-[image:var(--brand-gradient)] group-hover:text-white group-hover:shadow-primary/30">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="mt-6 rounded-3xl border border-border bg-card p-5 transition-all duration-500 group-hover:-translate-y-1 group-hover:shadow-xl group-hover:shadow-primary/5">
                  <h3 className="font-semibold">{st.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{st.text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </Section>
      )}

      {/* Tools & technology */}
      <section className="border-y border-border py-12">
        <p className="mb-6 text-center text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Tools &amp; technology we work with</p>
        <Marquee>
          {TOOLS.map((t) => (
            <span key={t} className="whitespace-nowrap px-6 font-display text-lg font-semibold text-muted-foreground/60 transition-colors hover:text-foreground">{t}</span>
          ))}
        </Marquee>
      </section>

      {/* Testimonials — only verified, consented testimonials are ever returned by the API */}
      {home.testimonials.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Testimonials" title="What our clients *say*" center />
          <div className="grid gap-6 md:grid-cols-3">{home.testimonials.map((t) => <TestimonialTile key={t.authorName + t.content.slice(0, 10)} t={t} />)}</div>
        </Section>
      )}

      {/* Expert advice band */}
      <section className="px-3 sm:px-6">
        <div className="relative mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 overflow-hidden rounded-[2rem] bg-[image:var(--brand-gradient)] p-8 text-white shadow-2xl shadow-primary/25 sm:p-10 lg:flex-row lg:items-center">
          <div className="grid-pattern pointer-events-none absolute inset-0 opacity-30" aria-hidden />
          <div className="relative">
            <p className="flex items-center gap-2 text-sm font-medium text-white/80"><Sparkles className="size-4" />Free 30-minute strategy call</p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">Need expert advice? Talk to a strategist.</h2>
          </div>
          <div className="relative flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-white bg-none text-[#4c2fd8] shadow-lg hover:bg-white/90"><Link href="/contact">Book a call <ArrowUpRight /></Link></Button>
            {phone && <Button asChild size="lg" variant="outline" className="border-white/40 bg-white/10 text-white hover:border-white hover:bg-white/20 hover:text-white"><a href={`tel:${phone.replace(/\s/g, '')}`}><Phone />{phone}</a></Button>}
            {whatsapp && <Button asChild size="lg" variant="outline" className="border-white/40 bg-white/10 text-white hover:border-white hover:bg-white/20 hover:text-white"><a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer"><MessageCircle />WhatsApp</a></Button>}
          </div>
        </div>
      </section>

      {/* Coverage */}
      <Section>
        <div className="relative grid items-center gap-12 lg:grid-cols-2">
          <SectionHeading eyebrow="Coverage" title="Serving businesses across *India & worldwide*" description="We work remotely with clients in Indian cities and international markets including the UAE and the UK." className="mb-0" />
          <div>
            {home.locations.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {home.locations.map((l) => (
                  <li key={l.slug}>
                    <Link href={`/${l.slug}`} className="group flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3.5 text-sm font-medium transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/10">
                      <MapPin className="size-4 text-primary transition-transform group-hover:scale-125" /> {l.city?.name ?? l.h1}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="rounded-3xl border border-border bg-card p-8">
                <MapPin className="size-8 text-primary" />
                <p className="mt-4 text-lg font-medium">Location pages are being prepared</p>
                <p className="mt-2 text-sm text-muted-foreground">Each page is written specifically for its market and reviewed before it goes live.</p>
              </div>
            )}
            <Link href="/locations" className="link-underline mt-6 inline-flex items-center gap-1 pb-0.5 text-sm font-semibold text-primary-strong">All locations <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </Section>

      {/* Blog */}
      {home.posts.length > 0 && (
        <Section className="bg-muted">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <SectionHeading eyebrow="Insights" title="Latest from the *blog*" className="mb-0" />
            <Button asChild variant="outline"><Link href="/blog">All articles <ArrowRight /></Link></Button>
          </div>
          <div className="mt-12 grid gap-6 md:grid-cols-3">{home.posts.map((p) => <PostTile key={p.slug} p={p} />)}</div>
        </Section>
      )}

      {/* FAQ */}
      {home.faqs.length > 0 && (
        <Section>
          <div className="grid gap-12 lg:grid-cols-[1fr_1.5fr]">
            <div>
              <SectionHeading eyebrow="FAQ" title="Questions, *answered*" description="Can't find what you're looking for? Our team replies within one business day." className="mb-8" />
              <Button asChild variant="outline"><Link href="/contact">Ask us anything <ArrowRight /></Link></Button>
            </div>
            <Accordion items={home.faqs.map((f) => ({ question: f.question, answer: f.answer }))} />
          </div>
          <JsonLd data={faqLd(home.faqs)} />
        </Section>
      )}

      {/* Contact */}
      <section id="contact" className="px-3 pb-24 sm:px-6 sm:pb-32">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[2.5rem] border border-border bg-muted">
          <div className="relative isolate grid gap-12 overflow-hidden px-6 py-14 sm:px-12 lg:grid-cols-2 lg:py-20">
            <Aurora intensity={0.55} />
            <div className="relative">
              <SectionHeading eyebrow="Let's talk" title={cta?.heading ?? 'Ready to *grow online?*'} description={cta?.text ?? 'Tell us about your goals. We will reply within one business day with next steps.'} className="mb-8" />
              <ul className="space-y-3 text-sm text-muted-foreground">
                {['Free consultation and marketing audit', 'Clear proposal with scope, timeline and pricing', 'Every task and report visible in your dashboard'].map((t) => (
                  <li key={t} className="flex items-center gap-3"><span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs text-primary">✓</span>{t}</li>
                ))}
              </ul>
            </div>
            <div className="relative rounded-3xl border border-border bg-card p-6 shadow-2xl shadow-primary/10 sm:p-8">
              <ContactForm services={home.services.map((x) => x.name)} formKey="home" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
