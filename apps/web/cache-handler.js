/**
 * Minimal Redis-backed Next.js cache handler so multiple web instances share
 * ISR/data cache and on-demand revalidation (revalidateTag) applies everywhere.
 * Enabled with NEXT_CACHE_REDIS=true. Only PUBLIC page data is cached (private
 * portals are rendered with no-store).
 */
const Redis = require('ioredis');

const redis = process.env.REDIS_URL ? new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: false }) : null;
const PREFIX = 'next-cache:';
const TAGS = 'next-cache-tags:';

module.exports = class RedisCacheHandler {
  constructor(options) {
    this.options = options;
  }

  async get(key) {
    if (!redis) return null;
    try {
      const raw = await redis.get(PREFIX + key);
      if (!raw) return null;
      const entry = JSON.parse(raw);
      // Tag invalidation check
      const tags = entry.tags ?? [];
      if (tags.length) {
        const stamps = await redis.hmget(TAGS + 'stamps', ...tags);
        if (stamps.some((s) => s && Number(s) > entry.lastModified)) return null;
      }
      return entry;
    } catch {
      return null;
    }
  }

  async set(key, data, ctx) {
    if (!redis) return;
    try {
      const entry = { value: data, lastModified: Date.now(), tags: ctx?.tags ?? data?.tags ?? [] };
      const ttl = ctx?.revalidate && typeof ctx.revalidate === 'number' ? Math.max(60, ctx.revalidate * 10) : 24 * 3600;
      await redis.set(PREFIX + key, JSON.stringify(entry), 'EX', ttl);
    } catch {
      /* cache is best-effort */
    }
  }

  async revalidateTag(tags) {
    if (!redis) return;
    const list = Array.isArray(tags) ? tags : [tags];
    if (!list.length) return;
    const now = Date.now();
    await redis.hset(TAGS + 'stamps', Object.fromEntries(list.map((t) => [t, String(now)])));
  }

  resetRequestCache() {}
};
