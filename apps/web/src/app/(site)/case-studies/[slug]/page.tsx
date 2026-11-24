import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { JsonLd, PageHero, Prose, Section } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { publicApi } from '@/lib/api-server';
import { renderMarkdown } from '@/lib/markdown';
import { articleLd, buildMetadata } from '@/lib/seo';

export const revalidate = 300;
type CS = { title: string; slug: string; summary: string | null; challenge: string | null; solution: string | null; results: string | null; metrics: { label: string; value: string }[] | null; coverImageUrl: string | null; clientName: string | null; seoTitle: string | null; metaDescription: string | null; publishedAt: string | null; updatedAt: string; service: { name: string; slug: string } | null; industry: { name: string } | null };
type Props = { params: Promise<{ slug: string }> };
const load = (slug: string) => publicApi<CS>(`/case-studies/${slug}`, { tags: ['case-studies'] });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load((await params).slug);
  return c ? buildMetadata({ title: c.seoTitle ?? c.title, description: c.metaDescription ?? c.summary, path: `/case-studies/${c.slug}`, image: c.coverImageUrl, type: 'article' }) : {};
}

export default async function CaseStudyPage({ params }: Props) {
  const c = await load((await params).slug);
  if (!c) notFound();
  const blocks: [string, string | null][] = [['The challenge', c.challenge], ['Our approach', c.solution], ['Results', c.results]];
  return (
    <>
      <PageHero eyebrow={c.clientName ?? c.industry?.name ?? 'Case study'} title={c.title} description={c.summary} crumbs={[{ name: 'Case studies', path: '/case-studies' }, { name: c.title, path: `/case-studies/${c.slug}` }]} />
      {c.metrics && c.metrics.length > 0 && (
        <div className="border-b border-border bg-muted/50">
          <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
            {c.metrics.map((m) => (
              <div key={m.label}><dd className="font-display text-3xl font-extrabold text-gradient">{m.value}</dd><dt className="mt-1 text-sm text-muted-foreground">{m.label}</dt></div>
            ))}
          </dl>
        </div>
      )}
      <Section>
        <div className="mx-auto max-w-3xl space-y-12">
          {c.coverImageUrl && <div className="relative aspect-video overflow-hidden rounded-2xl"><Image src={c.coverImageUrl} alt={c.title} fill className="object-cover" sizes="768px" priority /></div>}
          {blocks.filter(([, v]) => v).map(([h, v]) => (
            <div key={h}><h2 className="mb-4 text-2xl font-extrabold">{h}</h2><Prose html={renderMarkdown(v)} /></div>
          ))}
          {c.service && <Button asChild><Link href={`/services/${c.service.slug}`}>Explore {c.service.name}</Link></Button>}
        </div>
      </Section>
      <JsonLd data={articleLd({ title: c.title, description: c.summary, path: `/case-studies/${c.slug}`, image: c.coverImageUrl, publishedAt: c.publishedAt, updatedAt: c.updatedAt })} />
    </>
  );
}
