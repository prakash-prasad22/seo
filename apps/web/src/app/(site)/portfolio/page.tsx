import type { Metadata } from 'next';
import Link from 'next/link';
import { PortfolioTile } from '@/components/site/cards';
import { PageHero, Section } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/card';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import type { PortfolioCard } from '@/lib/types';

export const revalidate = 300;
export const metadata: Metadata = buildMetadata({ title: 'Portfolio', description: 'Selected websites, campaigns and creative work by The SEO Rush.', path: '/portfolio' });

export default async function PortfolioPage() {
  const items = (await publicApi<PortfolioCard[]>('/portfolio', { tags: ['portfolio'] })) ?? [];
  return (
    <>
      <PageHero eyebrow="Portfolio" title="Our work" description="A selection of projects we have delivered for clients." crumbs={[{ name: 'Portfolio', path: '/portfolio' }]} />
      <Section>
        {items.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <PortfolioTile key={p.slug} p={p} />)}</div>
        ) : (
          <EmptyState title="Portfolio coming soon" description="We only publish projects we have permission to share. Ask us for relevant examples during your consultation." action={<Button asChild><Link href="/contact">Request examples</Link></Button>} />
        )}
      </Section>
    </>
  );
}
