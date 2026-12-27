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
npm run db:setup
npm run bootstrap:admin
npm run start:dev
npm run lint
npm test
npm run build
~~~

`start:dev` runs validation and migration deployment automatically before NestJS starts. It intentionally does not regenerate Prisma Client on every Windows restart because a running Nest/Prisma process can lock the query-engine binary. Run `npm run db:setup` once after installing dependencies or changing the Prisma schema, while the backend is stopped. `bootstrap:admin` is intentionally a separate, one-time command; it is not run on every API restart. After the first successful bootstrap, set `BOOTSTRAP_ADMIN_ENABLED=false` and clear the bootstrap password from `.env`.

For production, run `npm run db:validate`, `npm run db:generate`, and `npm run db:migrate:deploy` as controlled deployment steps, then start the built application with `npm start`. Do not run `migrate dev`, `db push`, or bootstrap automatically in production.

Use versioned Prisma migrations; do not use db push as the normal workflow. Health endpoints are /api/v1/health/live and /api/v1/health/ready.
