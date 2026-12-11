export default () => ({
  app: { nodeEnv: process.env.NODE_ENV ?? 'development', port: Number(process.env.PORT ?? 4000), prefix: process.env.API_PREFIX ?? 'api/v1', trustProxy: process.env.TRUST_PROXY?.trim() || false },
  database: { url: process.env.DATABASE_URL },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '10m',
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
    refreshCookieName: process.env.JWT_REFRESH_COOKIE_NAME ?? 'examz_refresh',
    refreshKeyVersion: Number(process.env.JWT_REFRESH_KEY_VERSION ?? 1),
  },
  cors: { origins: (process.env.CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean) },
  security: {
    csrfCookieName: process.env.CSRF_COOKIE_NAME ?? 'examz_csrf',
    csrfHeaderName: 'x-csrf-token',
    rateLimitStore: process.env.RATE_LIMIT_STORE ?? 'local',
    redisRestUrl: process.env.REDIS_REST_URL,
    redisRestToken: process.env.REDIS_REST_TOKEN,
    // Development token previews are opt-in, never inferred from NODE_ENV.
    exposeDevelopmentTokens: process.env.EXPOSE_DEVELOPMENT_TOKENS === 'true',
  },
});
