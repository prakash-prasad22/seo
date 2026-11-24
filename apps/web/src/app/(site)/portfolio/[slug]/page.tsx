import { ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { PageHero, Prose, Section } from '@/components/site/primitives';
import { Button } from '@/components/ui/button';
import { publicApi } from '@/lib/api-server';
import { renderMarkdown } from '@/lib/markdown';
import { buildMetadata } from '@/lib/seo';

export const revalidate = 300;
type Item = { title: string; slug: string; summary: string | null; description: string | null; coverImageUrl: string | null; gallery: string[] | null; clientName: string | null; projectUrl: string | null; service: { name: string } | null; industry: { name: string } | null };
type Props = { params: Promise<{ slug: string }> };
const load = (slug: string) => publicApi<Item>(`/portfolio/${slug}`, { tags: ['portfolio'] });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  return p ? buildMetadata({ title: p.title, description: p.summary, path: `/portfolio/${p.slug}`, image: p.coverImageUrl }) : {};
}

export default async function PortfolioItemPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageHero eyebrow={p.service?.name} title={p.title} description={p.summary} crumbs={[{ name: 'Portfolio', path: '/portfolio' }, { name: p.title, path: `/portfolio/${p.slug}` }]}>
        {p.projectUrl && <Button asChild variant="glass" className="mt-8"><a href={p.projectUrl} target="_blank" rel="noopener noreferrer">Visit project <ExternalLink /></a></Button>}
      </PageHero>
      <Section>
        <div className="mx-auto max-w-4xl space-y-10">
          {p.coverImageUrl && <div className="relative aspect-video overflow-hidden rounded-2xl"><Image src={p.coverImageUrl} alt={p.title} fill className="object-cover" priority sizes="(min-width: 1024px) 896px, 100vw" /></div>}
          <dl className="grid gap-4 sm:grid-cols-3">
            {[['Client', p.clientName], ['Service', p.service?.name], ['Industry', p.industry?.name]].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-border p-4"><dt className="text-xs uppercase text-muted-foreground">{k}</dt><dd className="mt-1 font-semibold">{v}</dd></div>
            ))}
          </dl>
          <Prose html={renderMarkdown(p.description)} />
          {(p.gallery ?? []).length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {p.gallery!.map((g) => <div key={g} className="relative aspect-video overflow-hidden rounded-xl"><Image src={g} alt="" fill className="object-cover" sizes="50vw" loading="lazy" /></div>)}
            </div>
          )}
        </div>
      </Section>
    </>
  );
}
