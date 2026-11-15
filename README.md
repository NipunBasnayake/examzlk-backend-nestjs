# EXAMZ.LK Backend

NestJS 11 modular-monolith foundation with Prisma/PostgreSQL.

Commands: npm ci, npm run prisma:validate, npm run prisma:generate, npx prisma migrate dev --name foundation, npm run start:dev, npm run lint, npm test, npm run build.

Readiness is available at /api/v1/health/ready and checks PostgreSQL. Use versioned Prisma migrations; do not use db push as the normal workflow.
