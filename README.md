# EXAMZ.LK Backend

NestJS 11 modular-monolith foundation with Prisma/PostgreSQL.

## Requirements

Node.js 22+ and npm. Docker is optional when using an externally managed PostgreSQL database.

## Local environment

Copy .env.example to .env and set the local PostgreSQL credentials. DATABASE_URL is for a host-running PostgreSQL instance. COMPOSE_DATABASE_URL is used only when the backend Compose PostgreSQL container is used and must use the hostname postgres.

## First platform administrator

After applying database migrations, follow the [one-time platform super-admin bootstrap runbook](docs/BOOTSTRAP_PLATFORM_ADMIN.md). The bootstrap command reads credentials from your ignored local `.env`, stores the password as an Argon2id hash, and must be disabled immediately after the first successful run. Never commit `.env` or real credentials.

## PostgreSQL and Compose

For database-only development:

~~~powershell
docker compose up -d postgres
docker compose ps
docker compose logs -f postgres
docker compose down
~~~

For backend plus database:

~~~powershell
docker compose up --build
~~~

If host port 5432 is occupied, set POSTGRES_HOST_PORT=55432 and use a matching host-side DATABASE_URL. The Compose database is persistent and is not removed by docker compose down.

## Development and verification

~~~powershell
npm ci
npx prisma validate
npx prisma generate
npx prisma migrate dev --name foundation
npm run start:dev
npm run lint
npm test
npm run build
~~~

Use versioned Prisma migrations; do not use db push as the normal workflow. Health endpoints are /api/v1/health/live and /api/v1/health/ready.
