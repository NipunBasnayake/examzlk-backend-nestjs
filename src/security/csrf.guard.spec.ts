import { ForbiddenException } from '@nestjs/common';
import { CsrfGuard } from './csrf.guard';

const contextFor = (headers: Record<string, string>, cookies: Record<string, string> = {}) => ({
  switchToHttp: () => ({ getRequest: () => ({ headers, cookies }) }),
}) as never;

describe('CsrfGuard', () => {
  const guard = new CsrfGuard({ get: (path: string, fallback?: unknown) => path === 'cors.origins' ? ['https://app.examz.lk'] : fallback } as never);

  it('accepts a same-origin double-submit request', () => {
    expect(guard.canActivate(contextFor({ origin: 'https://app.examz.lk', 'x-csrf-token': 'token' }, { examz_csrf: 'token' }))).toBe(true);
  });

  it('rejects a cross-origin request even with a copied token', () => {
    expect(() => guard.canActivate(contextFor({ origin: 'https://attacker.invalid', 'x-csrf-token': 'token' }, { examz_csrf: 'token' }))).toThrow(ForbiddenException);
  });
});
