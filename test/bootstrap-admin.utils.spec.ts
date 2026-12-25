import { readBootstrapAdminConfig } from '../prisma/bootstrap-admin.utils';

describe('readBootstrapAdminConfig', () => {
  const valid = {
    BOOTSTRAP_ADMIN_ENABLED: 'true',
    BOOTSTRAP_ADMIN_EMAIL: '  ADMIN@EXAMZ.LK ',
    BOOTSTRAP_ADMIN_NAME: 'EXAMZ Platform Admin',
    BOOTSTRAP_ADMIN_PASSWORD: 'a-long-test-password-value',
  };

  it('normalizes the email and returns the configured display name', () => {
    expect(readBootstrapAdminConfig(valid)).toEqual({
      email: 'admin@examz.lk',
      displayName: 'EXAMZ Platform Admin',
      password: 'a-long-test-password-value',
    });
  });

  it('refuses to run unless the explicit one-time enable flag is true', () => {
    expect(() => readBootstrapAdminConfig({ ...valid, BOOTSTRAP_ADMIN_ENABLED: 'false' }))
      .toThrow(/bootstrap is disabled/i);
  });

  it('rejects an invalid email address', () => {
    expect(() => readBootstrapAdminConfig({ ...valid, BOOTSTRAP_ADMIN_EMAIL: 'not-an-email' }))
      .toThrow(/valid email/i);
  });

  it('rejects weak bootstrap passwords', () => {
    expect(() => readBootstrapAdminConfig({ ...valid, BOOTSTRAP_ADMIN_PASSWORD: 'short' }))
      .toThrow(/at least 8 characters/i);
  });

  it('requires the stronger bootstrap password policy in production', () => {
    expect(() => readBootstrapAdminConfig({ ...valid, NODE_ENV: 'production', BOOTSTRAP_ADMIN_PASSWORD: 'Admin@123' }))
      .toThrow(/at least 16 characters/i);
  });

  it('rejects missing display names', () => {
    expect(() => readBootstrapAdminConfig({ ...valid, BOOTSTRAP_ADMIN_NAME: ' ' }))
      .toThrow(/display name/i);
  });
});
