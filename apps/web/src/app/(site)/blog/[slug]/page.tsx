import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PostTile } from '@/components/site/cards';
import { ContactForm } from '@/components/site/contact-form';
import { JsonLd, PageHero, Prose, Section } from '@/components/site/primitives';
import { publicApi } from '@/lib/api-server';
import { renderMarkdown } from '@/lib/markdown';
import { articleLd, buildMetadata } from '@/lib/seo';
import type { PostCard } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export const revalidate = 300;
export const dynamicParams = true;
export async function generateStaticParams() {
  const list = await publicApi<{ data: PostCard[] }>('/blog?page=1&pageSize=30', { tags: ['blog'] });
  return (list?.data ?? []).map((p) => ({ slug: p.slug }));
}

type Post = PostCard & { content: string; seoTitle: string | null; metaDescription: string | null; canonicalUrl: string | null; robotsIndex: boolean; updatedAt: string; tags: { name: string; slug: string }[]; related: PostCard[] };
type Props = { params: Promise<{ slug: string }> };
const load = (slug: string) => publicApi<Post>(`/blog/${slug}`, { tags: ['blog', `post:${slug}`] });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return {};
  return buildMetadata({ title: p.seoTitle ?? p.title, description: p.metaDescription ?? p.excerpt, path: `/blog/${p.slug}`, canonicalUrl: p.canonicalUrl, noindex: !p.robotsIndex, image: p.coverImageUrl, type: 'article', publishedTime: p.publishedAt, modifiedTime: p.updatedAt });
}

export default async function BlogPostPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  return (
    <>
      <PageHero eyebrow={p.category?.name} title={p.title} description={p.excerpt} crumbs={[{ name: 'Blog', path: '/blog' }, { name: p.title, path: `/blog/${p.slug}` }]}>
        <p className="mt-6 text-sm text-muted-foreground">
          {p.author?.fullName ? `By ${p.author.fullName} · ` : ''}{formatDate(p.publishedAt)}{p.readingMinutes ? ` · ${p.readingMinutes} min read` : ''}
        </p>
      </PageHero>
      <Section>
        <article className="mx-auto max-w-3xl">
          {p.coverImageUrl && <div className="relative mb-10 aspect-video overflow-hidden rounded-2xl"><Image src={p.coverImageUrl} alt={p.title} fill priority sizes="768px" className="object-cover" /></div>}
          <Prose html={renderMarkdown(p.content)} />
          {p.tags.length > 0 && (
            <ul className="mt-10 flex flex-wrap gap-2 border-t border-border pt-6">
              {p.tags.map((t) => <li key={t.slug}><Link href={`/blog?tag=${t.slug}`} className="rounded-full bg-muted px-3 py-1 text-xs font-medium">#{t.name}</Link></li>)}
            </ul>
          )}
          <aside className="mt-12 rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-bold">Need help putting this into practice?</h2>
            <p className="mb-6 mt-1 text-muted-foreground">Our team can audit your site and build a plan.</p>
            <ContactForm services={[]} compact formKey="blog" />
          </aside>
        </article>
      </Section>
      {p.related.length > 0 && (
        <Section className="bg-muted/50">
          <h2 className="mb-8 text-2xl font-extrabold">Related articles</h2>
          <div className="grid gap-6 md:grid-cols-3">{p.related.map((r) => <PostTile key={r.slug} p={r} />)}</div>
        </Section>
      )}
      <JsonLd data={articleLd({ title: p.title, description: p.excerpt, path: `/blog/${p.slug}`, image: p.coverImageUrl, author: p.author?.fullName, publishedAt: p.publishedAt, updatedAt: p.updatedAt })} />
    </>
  );
}
