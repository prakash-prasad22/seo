import { NextResponse, type NextRequest } from 'next/server';

/**
 * Edge middleware:
 *  1. Admin-managed URL redirects (cached map, refreshed every 2 minutes per instance)
 *  2. Fast redirect to /login for portal routes without a session cookie
 *     (real authorization is always enforced by the API)
 */
type Redirect = { sourcePath: string; targetUrl: string; statusCode: number };
let cache: { at: number; map: Map<string, Redirect> } | null = null;
const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4100';

async function redirects() {
  if (cache && Date.now() - cache.at < 120_000) return cache.map;
  try {
    const res = await fetch(`${API}/api/v1/public/redirects`, { signal: AbortSignal.timeout(1500) });
    const list = res.ok ? ((await res.json()) as Redirect[]) : [];
    cache = { at: Date.now(), map: new Map(list.map((r) => [r.sourcePath.toLowerCase(), r])) };
  } catch {
    cache = { at: Date.now(), map: cache?.map ?? new Map() };
  }
  return cache.map;
}

const PORTALS = ['/admin', '/client', '/freelancer'];

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (PORTALS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    if (!req.cookies.get('tsr_session')) {
      const url = req.nextUrl.clone();
      url.pathname = '/login';
      url.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  const normalized = (pathname.replace(/\/+$/, '') || '/').toLowerCase();
  const hit = (await redirects()).get(normalized);
  if (hit) {
    if (hit.statusCode === 410) return new NextResponse('Gone', { status: 410, headers: { 'X-Robots-Tag': 'noindex' } });
    fetch(`${API}/api/v1/public/redirects/hit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: hit.sourcePath }) }).catch(() => undefined);
    const target = hit.targetUrl.startsWith('/') ? new URL(hit.targetUrl, req.url) : new URL(hit.targetUrl);
    return NextResponse.redirect(target, hit.statusCode as 301 | 302 | 307 | 308);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/|api/|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|gif|webp|avif|svg|ico|css|js|woff2?)$).*)'],
};
