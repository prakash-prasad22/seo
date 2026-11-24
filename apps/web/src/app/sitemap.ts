import type { MetadataRoute } from 'next';
import { publicApi } from '@/lib/api-server';
import { SITE_URL } from '@/lib/utils';

export const revalidate = 600;

/** Dynamic XML sitemap: only published, indexable URLs (from the API). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const urls = (await publicApi<{ path: string; lastModified: string; priority: number }[]>('/sitemap', { revalidate: 600, tags: ['sitemap'] })) ?? [];
  const staticPaths = ['/services', '/locations', '/portfolio', '/case-studies', '/pricing', '/blog', '/careers', '/contact'];
  const seen = new Set(urls.map((u) => u.path));
  return [
    ...urls.map((u) => ({ url: `${SITE_URL}${u.path}`, lastModified: new Date(u.lastModified), priority: u.priority })),
    ...staticPaths.filter((p) => !seen.has(p)).map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: 'weekly' as const, priority: 0.7 })),
  ];
}
