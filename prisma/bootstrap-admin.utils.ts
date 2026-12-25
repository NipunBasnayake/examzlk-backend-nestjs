export type BootstrapAdminConfig = {
  email: string;
  displayName: string;
  password: string;
};

type Environment = Record<string, string | undefined>;

export function readBootstrapAdminConfig(env: Environment = process.env): BootstrapAdminConfig {
  if (env.BOOTSTRAP_ADMIN_ENABLED !== 'true') {
    throw new Error('Admin bootstrap is disabled. Set BOOTSTRAP_ADMIN_ENABLED=true for the one-time run.');
  }

  const email = env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
  const displayName = env.BOOTSTRAP_ADMIN_NAME?.trim();
  const password = env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('BOOTSTRAP_ADMIN_EMAIL must contain a valid email address.');
  }
  if (!displayName || displayName.length < 2 || displayName.length > 100) {
    throw new Error('BOOTSTRAP_ADMIN_NAME (display name) must contain between 2 and 100 characters.');
  }
  const minimumPasswordLength = env.NODE_ENV === 'production' ? 16 : 8;
  if (!password || password.length < minimumPasswordLength) {
    throw new Error(`BOOTSTRAP_ADMIN_PASSWORD must contain at least ${minimumPasswordLength} characters${env.NODE_ENV === 'production' ? ' in production' : ' in development'}.`);
  }

  return { email, displayName, password };
}
