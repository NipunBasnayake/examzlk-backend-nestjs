# EXAMZ.LK Phase 04 — Examination Management Foundation

Status: Implemented on `phase-04/examination-management`
Depends on: Phase 03 Academic Structure (PR #6)

## Delivered backend scope
- Tenant-scoped Examination, ExaminationSubject, ExaminationClass and ExaminationSession models.
- PostgreSQL migration `0003_examination_management` with composite tenant foreign keys, indexes and check constraints.
- NestJS endpoints for examination list/detail/create/update/archive.
- Subject and class configuration with workspace ownership validation.
- Session create/update/cancel with time-range validation and same-venue overlap checks.
- Workspace permissions `examination.read` and `examination.manage`, seeded idempotently.
- Service tests for tenant isolation and invalid marks.

## API
- `GET /api/v1/examinations?q=&status=&year=`
- `GET /api/v1/examinations/:id`
- `POST /api/v1/examinations`
- `PATCH /api/v1/examinations/:id`
- `PUT /api/v1/examinations/:id/configure`
- `DELETE /api/v1/examinations/:id`
- `POST /api/v1/examinations/:id/sessions`
- `PATCH /api/v1/examinations/:id/sessions/:sessionId`
- `DELETE /api/v1/examinations/:id/sessions/:sessionId`

## Safety and lifecycle rules
- Tenant ID is always taken from the authenticated workspace context.
- Subjects/classes from another tenant or archived academic records are rejected.
- Pass marks cannot exceed maximum marks; duration and session time ranges are checked in the service and database.
- Scheduled sessions prevent removal of their examination subject; scheduled sessions must be cancelled before archive.
- Completed examinations are read-only.
- List responses are capped at 100 records.

## Deferred
Student enrolment, question bank, paper authoring, attendance, marking and result publication remain separate phases.

## Validation
GitHub Actions runs Prisma validation/generation, PostgreSQL migration deployment, lint, unit tests and build. See the latest run linked from PR #7 before merge.
