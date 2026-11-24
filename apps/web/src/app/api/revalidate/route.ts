import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'crypto';

/** On-demand ISR invalidation, called by the API worker after content changes. */
export async function POST(req: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET ?? '';
  const given = req.headers.get('x-revalidate-secret') ?? '';
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { tags?: string[]; paths?: string[] };
  const tags = (body.tags ?? []).filter((t) => /^[a-z0-9:_-]{1,80}$/.test(t)).slice(0, 50);
  const paths = (body.paths ?? []).filter((p) => p.startsWith('/') && p.length < 300).slice(0, 50);
  tags.forEach((t) => revalidateTag(t));
  paths.forEach((p) => revalidatePath(p));
  revalidateTag('sitemap');
  return NextResponse.json({ revalidated: { tags, paths } });
}
