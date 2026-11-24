import type { Metadata } from 'next';
import { SITE_NAME, SITE_URL } from './utils';

export interface SeoInput {
  title: string;
  description?: string | null;
  path: string;
  canonicalUrl?: string | null;
  image?: string | null;
  noindex?: boolean;
  nofollow?: boolean;
  type?: 'website' | 'article';
  publishedTime?: string | null;
  modifiedTime?: string | null;
}

export const absoluteUrl = (path: string) => (path.startsWith('http') ? path : `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`);

/** Unique, server-rendered metadata for every indexable page. */
export function buildMetadata(i: SeoInput): Metadata {
  const canonical = i.canonicalUrl ? absoluteUrl(i.canonicalUrl) : absoluteUrl(i.path);
  const description = i.description ?? undefined;
  return {
    // Avoid "X | The SEO Rush | The SEO Rush" when the CMS title already contains the brand
    title: i.title.includes(SITE_NAME) ? { absolute: i.title } : i.title,
    description,
    alternates: { canonical },
    robots: { index: !i.noindex, follow: !i.nofollow, googleBot: { index: !i.noindex, follow: !i.nofollow } },
    openGraph: {
      title: i.title,
      description,
      url: canonical,
      siteName: SITE_NAME,
      type: i.type ?? 'website',
      images: i.image ? [{ url: i.image }] : undefined,
      ...(i.type === 'article' ? { publishedTime: i.publishedTime ?? undefined, modifiedTime: i.modifiedTime ?? undefined } : {}),
    },
    twitter: { card: i.image ? 'summary_large_image' : 'summary', title: i.title, description },
  };
}

// ---- Structured data (only truthful, visible information) ------------------------

export function organizationLd(site: { organization: { name: string; email?: string | null; logoUrl?: string | null }; social?: Record<string, string> }) {
  const sameAs = Object.values(site.social ?? {}).filter((v) => typeof v === 'string' && v.startsWith('http'));
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: site.organization.name,
    url: SITE_URL,
    ...(site.organization.logoUrl ? { logo: site.organization.logoUrl } : {}),
    ...(site.organization.email ? { email: site.organization.email } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absoluteUrl(it.path) })),
  };
}

export function serviceLd(s: { name: string; description?: string | null; path: string; areaServed?: string; serviceType?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: s.name,
    serviceType: s.serviceType ?? s.name,
    description: s.description ?? undefined,
    url: absoluteUrl(s.path),
    provider: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    ...(s.areaServed ? { areaServed: s.areaServed } : {}),
  };
}

export function articleLd(a: { title: string; description?: string | null; path: string; image?: string | null; author?: string | null; publishedAt?: string | null; updatedAt?: string | null }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.title,
    description: a.description ?? undefined,
    image: a.image ?? undefined,
    mainEntityOfPage: absoluteUrl(a.path),
    datePublished: a.publishedAt ?? undefined,
    dateModified: a.updatedAt ?? a.publishedAt ?? undefined,
    author: a.author ? { '@type': 'Person', name: a.author } : { '@type': 'Organization', name: SITE_NAME },
    publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
  };
}

export function faqLd(faqs: { question: string; answer: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  };
}
