import { Injectable } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { RedisService } from './redis.service';

interface ThrottlerStorageRecord {
  totalHits: number;
  timeToExpire: number;
  isBlocked: boolean;
  timeToBlockExpire: number;
}

/** Redis-backed throttler storage so rate limits are shared across API instances. */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly redis: RedisService) {}

  async increment(key: string, ttl: number, limit: number, blockDuration: number, throttlerName: string): Promise<ThrottlerStorageRecord> {
    const hitsKey = `thr:${throttlerName}:${key}`;
    const blockKey = `${hitsKey}:blocked`;
    const r = this.redis.client;
    const blockedTtl = await r.pttl(blockKey);
    if (blockedTtl > 0) {
      return { totalHits: limit + 1, timeToExpire: Math.ceil(blockedTtl / 1000), isBlocked: true, timeToBlockExpire: Math.ceil(blockedTtl / 1000) };
    }
    const [[, hits], [, pttl]] = (await r.multi().incr(hitsKey).pttl(hitsKey).exec()) as [[null, number], [null, number]];
    if (pttl < 0) await r.pexpire(hitsKey, ttl);
    const timeToExpire = Math.ceil((pttl > 0 ? pttl : ttl) / 1000);
    if (hits > limit) {
      await r.set(blockKey, '1', 'PX', blockDuration || ttl);
      return { totalHits: hits, timeToExpire, isBlocked: true, timeToBlockExpire: Math.ceil((blockDuration || ttl) / 1000) };
    }
    return { totalHits: hits, timeToExpire, isBlocked: false, timeToBlockExpire: 0 };
  }
}
