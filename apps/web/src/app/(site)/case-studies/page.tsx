import type { Metadata } from 'next';
import Link from 'next/link';
import { CaseStudyTile } from '@/components/site/cards';
import { PageHero, Section } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/card';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import type { CaseStudyCard } from '@/lib/types';

export const revalidate = 300;
export const metadata: Metadata = buildMetadata({ title: 'Case Studies', description: 'Verified client results from SEO, paid media and web projects delivered by The SEO Rush.', path: '/case-studies' });

export default async function CaseStudiesPage() {
  const items = (await publicApi<CaseStudyCard[]>('/case-studies', { tags: ['case-studies'] })) ?? [];
  return (
    <>
      <PageHero eyebrow="Case studies" title="Client results" description="Every case study is verified with the client before we publish it." crumbs={[{ name: 'Case studies', path: '/case-studies' }]} />
      <Section>
        {items.length ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{items.map((c) => <CaseStudyTile key={c.slug} c={c} />)}</div>
        ) : (
          <EmptyState title="Case studies are on the way" description="We are documenting verified results with our clients' permission. Book a call and we'll walk you through relevant work." action={<Button asChild><Link href="/contact">Book a call</Link></Button>} />
        )}
      </Section>
    </>
  );
}
