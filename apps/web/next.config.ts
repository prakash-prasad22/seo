import type { NextConfig } from 'next';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';

// Load the monorepo root .env for local development
loadEnv({ path: resolve(__dirname, '../../.env') });

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4100';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' }] : []),
];

const nextConfig: NextConfig = {
  // Standalone output is used for Docker images (symlinks need elevated rights on Windows dev machines)
  output: process.env.NEXT_STANDALONE === 'true' ? 'standalone' : undefined,
  outputFileTracingRoot: resolve(__dirname, '../..'),
  poweredByHeader: false,
  transpilePackages: ['@tsr/shared'],
  // Shared ISR/data cache across instances (Redis) when REDIS_URL is set in production
  cacheHandler: process.env.NEXT_CACHE_REDIS === 'true' ? require.resolve('./cache-handler.js') : undefined,
  cacheMaxMemorySize: process.env.NEXT_CACHE_REDIS === 'true' ? 0 : undefined,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
      { protocol: 'http', hostname: 'localhost' },
    ],
  },
  env: {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ?? process.env.APP_URL ?? 'http://localhost:3000',
    NEXT_PUBLIC_SITE_NAME: process.env.NEXT_PUBLIC_SITE_NAME ?? 'The SEO Rush',
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '',
  },
  async rewrites() {
    // In production Nginx routes /api/* to the API directly; this keeps dev same-origin.
    return [{ source: '/api/v1/:path*', destination: `${API}/api/v1/:path*` }];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/(admin|client|freelancer)/:path*', headers: [{ key: 'Cache-Control', value: 'private, no-store' }, { key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default nextConfig;
