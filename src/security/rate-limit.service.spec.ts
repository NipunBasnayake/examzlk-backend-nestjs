import { LocalRateLimitStore } from './rate-limit.service';

describe('LocalRateLimitStore', () => {
  it('blocks requests above the configured limit and reports retry time', async () => {
    const store = new LocalRateLimitStore();
    expect(await store.consume('login:test', 2, 60_000)).toMatchObject({ allowed: true });
    expect(await store.consume('login:test', 2, 60_000)).toMatchObject({ allowed: true });
    expect(await store.consume('login:test', 2, 60_000)).toMatchObject({ allowed: false, retryAfterSeconds: expect.any(Number) });
  });
});
