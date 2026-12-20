# Phase 08.1 — Student Management Stabilization

## Scope
- Correct the nested relation-filter syntax that previously stopped ESLint from parsing the student service.
- Expand unit coverage for directory filtering, pagination bounds, profile normalization, duplicate constraints, tenant isolation, archiving, enrolments and class rosters.
- Add DTO boundary tests for UUIDs, pagination and academic-year validation.
- Add a tenant-scoped eligible-membership lookup for the student profile workflow. It returns only active memberships assigned the active STUDENT role and excludes memberships that already have a student profile.
- Protect the lookup with the `student.manage` workspace permission and cap results at 50.

## API addition
`GET /students/eligible-memberships?q=<search>&limit=<1..50>`

The endpoint searches display name and email within the active workspace. It does not expose memberships from another tenant or memberships that already have a student profile.

## Verification
Run the backend validation workflow in this order:
1. `npx prisma validate`
2. `npx prisma generate`
3. `npm run prisma:migrate:deploy`
4. `npm run lint`
5. `npm test -- --runInBand`
6. `npm run build`

A successful Prisma migration does not substitute for lint, tests, or compilation. Merge only after all required checks pass.
