import 'server-only';
import { cookies } from 'next/headers';
import type { SessionUser } from '@tsr/shared';

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4100';

/**
 * Public, cacheable data for server components (ISR). Never forwards cookies,
 * so private data can never end up in a shared cache.
 */
export async function publicApi<T>(path: string, opts: { revalidate?: number; tags?: string[] } = {}): Promise<T | null> {
  try {
    const res = await fetch(`${API}/api/v1/public${path}`, {
      next: { revalidate: opts.revalidate ?? 300, tags: ['site', ...(opts.tags ?? [])] },
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    // Graceful degradation if the API is briefly unreachable during build/revalidation
    console.error(`[publicApi] ${path}:`, (e as Error).message);
    return null;
  }
}

/** Authenticated, uncached server-side request forwarding the user's session cookie. */
export async function privateApi<T>(path: string): Promise<{ status: number; data: T | null }> {
  const jar = await cookies();
  const cookie = jar
    .getAll()
    .filter((c) => c.name.startsWith('tsr_'))
    .map((c) => `${c.name}=${c.value}`)
    .join('; ');
  try {
    const res = await fetch(`${API}/api/v1${path}`, { cache: 'no-store', headers: { Cookie: cookie, Accept: 'application/json' } });
    return { status: res.status, data: res.ok ? ((await res.json()) as T) : null };
  } catch {
    return { status: 503, data: null };
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  if (!jar.get('tsr_session')) return null;
  const { data } = await privateApi<{ user: SessionUser | null }>('/auth/me');
  return data?.user ?? null;
}
