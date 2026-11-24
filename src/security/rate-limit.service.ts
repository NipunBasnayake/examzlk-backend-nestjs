import { HttpException, HttpStatus, Injectable } from '@nestjs/common';

export interface RateLimitStore { consume(key: string, limit: number, windowMs: number): Promise<{ allowed: boolean; retryAfterSeconds: number }> }

/** Local development adapter. Production must bind this abstraction to a shared Redis/KeyDB store. */
@Injectable()
export class LocalRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();
  async consume(key: string, limit: number, windowMs: number) { const now = Date.now(); const current = this.buckets.get(key); const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current; bucket.count += 1; this.buckets.set(key, bucket); return { allowed: bucket.count <= limit, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) }; }
}

@Injectable()
export class RateLimitService {
  constructor(private readonly store: LocalRateLimitStore) {}
  async assert(key: string, limit = 10, windowMs = 60_000) { const result = await this.store.consume(key, limit, windowMs); if (!result.allowed) throw new HttpException({ message: 'Too many requests', retryAfterSeconds: result.retryAfterSeconds }, HttpStatus.TOO_MANY_REQUESTS); }
}
