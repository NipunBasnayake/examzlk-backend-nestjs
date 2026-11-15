export default () => ({
  app: { nodeEnv: process.env.NODE_ENV ?? 'development', port: Number(process.env.PORT ?? 4000), prefix: process.env.API_PREFIX ?? 'api/v1' },
  database: { url: process.env.DATABASE_URL },
  cors: { origins: (process.env.CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean) },
});
