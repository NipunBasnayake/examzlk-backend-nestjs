# Phase 03 — Academic Structure

Phase 03 introduces workspace-scoped Subjects and Classes. Subject and class codes are unique per workspace; classes can be associated with multiple active subjects.

All endpoints require a valid access token and the active workspace header `X-Workspace-Id`.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/v1/subjects?q= | List active subjects |
| POST | /api/v1/subjects | Create a subject |
| PATCH | /api/v1/subjects/:id | Update a subject |
| DELETE | /api/v1/subjects/:id | Archive a subject |
| GET | /api/v1/classes?q= | List active classes with subjects |
| POST | /api/v1/classes | Create a class and optional subject links |
| PATCH | /api/v1/classes/:id | Update a class and optionally replace subject links |
| DELETE | /api/v1/classes/:id | Archive a class |

## Integrity and deployment
- Composite foreign keys prevent cross-workspace class/subject associations.
- Archive operations are soft deletes, preserving references for future examination workflows.
- Apply the versioned migration using `npm run prisma:migrate:deploy`; do not use `prisma db push` in production.
- Run Prisma validation, generation, lint, unit tests, and build before deployment.
