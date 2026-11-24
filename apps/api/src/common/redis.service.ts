import { Global, Injectable, Logger, Module, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { env } from '../config/env';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  readonly client: Redis;

  constructor() {
    this.client = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 3, enableReadyCheck: true, lazyConnect: false });
    this.client.on('error', (e) => this.logger.warn(`Redis error: ${e.message}`));
  }

  async onModuleDestroy() {
    await this.client.quit().catch(() => undefined);
  }
}

/**
 * JSON cache with prefix invalidation. Only PUBLIC data may be cached under
 * `public:*`; private data is never cached in shared keys.
 */
@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  constructor(private readonly redis: RedisService) {}

  async get<T>(key: string): Promise<T | undefined> {
    try {
      const raw = await this.redis.client.get(key);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch (e) {
      this.logger.warn(`cache get failed: ${(e as Error).message}`);
      return undefined;
    }
  }

  async set(key: string, value: unknown, ttlSeconds = 300) {
    try {
      await this.redis.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (e) {
      this.logger.warn(`cache set failed: ${(e as Error).message}`);
    }
  }

  async wrap<T>(key: string, ttlSeconds: number, fn: () => Promise<T>): Promise<T> {
    const hit = await this.get<T>(key);
    if (hit !== undefined) return hit;
    const value = await fn();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  async del(...keys: string[]) {
    if (keys.length) await this.redis.client.del(...keys).catch(() => undefined);
  }

  async invalidatePrefix(prefix: string) {
    try {
      let cursor = '0';
      do {
        const [next, keys] = await this.redis.client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
        cursor = next;
        if (keys.length) await this.redis.client.del(...keys);
      } while (cursor !== '0');
    } catch (e) {
      this.logger.warn(`cache invalidate failed: ${(e as Error).message}`);
    }
  }
}

@Global()
@Module({ providers: [RedisService, CacheService], exports: [RedisService, CacheService] })
export class RedisModule {}
