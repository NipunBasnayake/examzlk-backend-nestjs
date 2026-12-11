import { HttpException, HttpStatus, Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface RateLimitStore { consume(key: string, limit: number, windowMs: number): Promise<{ allowed: boolean; retryAfterSeconds: number }> }
export const RATE_LIMIT_STORE = Symbol('RATE_LIMIT_STORE');

@Injectable()
export class LocalRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();
  private calls = 0;
  async consume(key: string, limit: number, windowMs: number) {
    const now = Date.now();
    if (++this.calls % 256 === 0) for (const [bucketKey, bucket] of this.buckets) if (bucket.resetAt <= now) this.buckets.delete(bucketKey);
    if (this.buckets.size > 50_000) { const oldestKey = this.buckets.keys().next().value; if (oldestKey) this.buckets.delete(oldestKey); }
    const current = this.buckets.get(key);
    const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
    bucket.count += 1;
    this.buckets.set(key, bucket);
    return { allowed: bucket.count <= limit, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
}

/** Upstash-compatible Redis REST adapter. It fails closed when the shared store is unavailable. */
@Injectable()
export class RedisRestRateLimitStore implements RateLimitStore {
  constructor(private readonly url: string, private readonly token: string) {}
  async consume(key: string, limit: number, windowMs: number) {
    const script = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]); end; local ttl=redis.call('PTTL',KEYS[1]); return {n,ttl}";
    try {
      const response = await fetch(this.url.replace(/\/$/, '') + '/', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + this.token, 'Content-Type': 'application/json' },
        body: JSON.stringify(['EVAL', script, '1', key, String(windowMs)]),
        signal: AbortSignal.timeout(2500),
      });
      if (!response.ok) throw new Error('Redis rate-limit request failed');
      const payload = await response.json() as { result?: [number, number]; error?: string };
      if (payload.error || !Array.isArray(payload.result) || payload.result.length < 2) throw new Error('Invalid Redis rate-limit response');
      const [count, ttl] = payload.result;
      return { allowed: Number(count) <= limit, retryAfterSeconds: Math.max(1, Math.ceil(Number(ttl) / 1000)) };
    } catch {
      throw new ServiceUnavailableException('Security rate-limit service is unavailable');
    }
  }
}

@Injectable()
export class RateLimitService {
  constructor(private readonly store: RateLimitStore) {}
  async assert(key: string, limit = 10, windowMs = 60_000) {
    const result = await this.store.consume(key, limit, windowMs);
    if (!result.allowed) throw new HttpException({ message: 'Too many requests', retryAfterSeconds: result.retryAfterSeconds }, HttpStatus.TOO_MANY_REQUESTS);
  }
}
