import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/utils';

export default function robots(): MetadataRoute.Robots {
  const production = process.env.NODE_ENV === 'production' && SITE_URL.startsWith('https://') && process.env.ALLOW_INDEXING !== 'false';
  return {
    rules: production
      ? [{ userAgent: '*', allow: '/', disallow: ['/admin', '/client', '/freelancer', '/api/', '/login', '/register', '/reset-password', '/verify-email', '/forgot-password'] }]
      : [{ userAgent: '*', disallow: '/' }], // never index staging/dev
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
