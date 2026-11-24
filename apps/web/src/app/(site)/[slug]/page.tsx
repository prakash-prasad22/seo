import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LocationView } from '@/components/site/location-view';
import { PageHero, Prose, Section } from '@/components/site/primitives';
import { PlaceholderNotice } from '@/components/ui/card';
import { publicApi } from '@/lib/api-server';
import { renderMarkdown } from '@/lib/markdown';
import { buildMetadata } from '@/lib/seo';
import type { CmsPage, LocationPage } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export const revalidate = 300;
export const dynamicParams = true;

/**
 * Root-level slugs resolve to either a published location page
 * (e.g. /digital-marketing-agency-in-patna) or a CMS page (about, legal pages).
 */
export async function generateStaticParams() {
  const locs = await publicApi<{ slug: string }[]>('/locations', { tags: ['locations'] });
  return [...(locs ?? []).map((l) => ({ slug: l.slug })), { slug: 'about' }, { slug: 'privacy-policy' }, { slug: 'terms-and-conditions' }, { slug: 'refund-policy' }];
}

type Props = { params: Promise<{ slug: string }> };

async function resolve(slug: string) {
  if (!/^[a-z0-9-]{1,191}$/.test(slug) || slug === 'home') return null;
  const loc = await publicApi<LocationPage>(`/locations/${slug}`, { tags: ['locations', `location:${slug}`] });
  if (loc) return { kind: 'location' as const, loc };
  const page = await publicApi<CmsPage>(`/pages/${slug}`, { tags: ['pages', `page:${slug}`] });
  if (page) return { kind: 'page' as const, page };
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) return {};
  if (r.kind === 'location') {
    const l = r.loc;
    return buildMetadata({ title: l.seoTitle, description: l.metaDescription, path: `/${slug}`, canonicalUrl: l.canonicalUrl, noindex: !l.robotsIndex, nofollow: !l.robotsFollow, image: l.heroImageUrl });
  }
  const p = r.page;
  return buildMetadata({ title: p.seoTitle ?? p.title, description: p.metaDescription ?? p.excerpt, path: `/${slug}`, canonicalUrl: p.canonicalUrl, noindex: !p.robotsIndex || p.isPlaceholder, nofollow: !p.robotsFollow, image: p.ogImageUrl });
}

export default async function SlugPage({ params }: Props) {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) notFound();
  if (r.kind === 'location') return <LocationView loc={r.loc} />;
  const p = r.page;
  return (
    <>
      <PageHero title={p.title} description={p.excerpt} crumbs={[{ name: p.title, path: `/${slug}` }]} />
      <Section>
        <div className="mx-auto max-w-3xl space-y-6">
          {p.isPlaceholder && <PlaceholderNotice>This page contains placeholder text and must be reviewed by the business owner before launch.</PlaceholderNotice>}
          <Prose html={renderMarkdown(p.content)} />
          {p.pageType === 'LEGAL' && <p className="text-sm text-muted-foreground">Last updated {formatDate(p.updatedAt)}</p>}
        </div>
      </Section>
    </>
  );
}
