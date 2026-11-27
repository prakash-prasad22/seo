import type { Metadata } from 'next';
import { ServiceTile } from '@/components/site/cards';
import { Reveal } from '@/components/site/motion';
import { PageHero, Section } from '@/components/site/primitives';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import type { ServiceCard } from '@/lib/types';

export const revalidate = 300;
export const metadata: Metadata = buildMetadata({
  title: 'Digital Marketing Services — SEO, Ads, Social, Content & Web',
  description: 'Explore SEO, local SEO, technical SEO, Google Ads, Meta Ads, social media marketing, content, design, video and web development services from The SEO Rush.',
  path: '/services',
});

export default async function ServicesPage() {
  const cats = (await publicApi<{ name: string; slug: string; description: string | null; services: ServiceCard[] }[]>('/services', { tags: ['services'] })) ?? [];
  return (
    <>
      <PageHero eyebrow="Services" title="Everything you need to grow online" description="Strategy, execution and reporting across search, paid media, content, creative and development." crumbs={[{ name: 'Services', path: '/services' }]} />
      {cats.map((c, ci) => (
        <Section key={c.slug} className={ci % 2 ? 'bg-muted/50' : ''}>
          <h2 id={c.slug} className="mb-2 scroll-mt-28text-2xl font-extrabold sm:text-3xl">{c.name}</h2>
          {c.description && <p className="mb-8 max-w-2xl text-muted-foreground">{c.description}</p>}
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {c.services.map((s, i) => <Reveal key={s.slug} delay={(i % 3) * 70}><ServiceTile s={s} showPrice /></Reveal>)}
          </div>
        </Section>
      ))}
    </>
  );
}
