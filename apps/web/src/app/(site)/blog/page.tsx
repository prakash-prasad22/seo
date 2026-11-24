import type { Metadata } from 'next';
import Link from 'next/link';
import { PostTile } from '@/components/site/cards';
import { PageHero, Section } from '@/components/site/primitives';
import { EmptyState } from '@/components/ui/card';
import { publicApi } from '@/lib/api-server';
import { buildMetadata } from '@/lib/seo';
import type { PostCard } from '@/lib/types';
import { cn } from '@/lib/utils';

export const revalidate = 300;
type Props = { searchParams: Promise<{ page?: string; category?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page, category } = await searchParams;
  const p = Number(page) || 1;
  return buildMetadata({
    title: category ? `${category.replace(/-/g, ' ')} articles` : p > 1 ? `Blog — page ${p}` : 'Digital Marketing Blog',
    description: 'Practical guides on SEO, paid ads, content marketing and web development from The SEO Rush team.',
    path: `/blog${category ? `?category=${category}` : p > 1 ? `?page=${p}` : ''}`,
  });
}

export default async function BlogPage({ searchParams }: Props) {
  const { page, category } = await searchParams;
  const p = Math.max(1, Number(page) || 1);
  const [list, cats] = await Promise.all([
    publicApi<{ data: PostCard[]; meta: { totalPages: number } }>(`/blog?page=${p}&pageSize=9${category ? `&category=${encodeURIComponent(category)}` : ''}`, { tags: ['blog'] }),
    publicApi<{ name: string; slug: string }[]>('/blog-categories', { tags: ['blog'] }),
  ]);
  const posts = list?.data ?? [];
  const pages = list?.meta.totalPages ?? 1;
  return (
    <>
      <PageHero eyebrow="Blog" title="Insights & guides" description="Actionable articles on SEO, paid media, content and websites." crumbs={[{ name: 'Blog', path: '/blog' }]} />
      <Section>
        {!!cats?.length && (
          <nav aria-label="Blog categories" className="mb-10 flex flex-wrap gap-2">
            <Link href="/blog" className={cn('rounded-full border px-4 py-1.5 text-sm', !category ? 'border-primary bg-primary/10 text-primary-strong' : 'border-border hover:border-primary')}>All</Link>
            {cats.map((c) => (
              <Link key={c.slug} href={`/blog?category=${c.slug}`} className={cn('rounded-full border px-4 py-1.5 text-sm', category === c.slug ? 'border-primary bg-primary/10 text-primary-strong' : 'border-border hover:border-primary')}>{c.name}</Link>
            ))}
          </nav>
        )}
        {posts.length ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{posts.map((post) => <PostTile key={post.slug} p={post} />)}</div>
        ) : (
          <EmptyState title="No articles yet" description="New articles are published regularly — check back soon." />
        )}
        {pages > 1 && (
          <nav aria-label="Pagination" className="mt-12 flex justify-center gap-2">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link key={n} href={`/blog?page=${n}${category ? `&category=${category}` : ''}`} aria-current={n === p ? 'page' : undefined} className={cn('flex size-10 items-center justify-center rounded-lg border text-sm font-medium', n === p ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary')}>{n}</Link>
            ))}
          </nav>
        )}
      </Section>
    </>
  );
}
