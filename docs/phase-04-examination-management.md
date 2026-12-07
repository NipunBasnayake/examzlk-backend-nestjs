# EXAMZ.LK Phase 04 — Examination Management Foundation

Status: Planned / implementation kickoff
Target: `dev`
Feature branch: `phase-04/examination-management`
Depends on: Phase 03 Academic Structure (PR #6)

## Goal
Introduce tenant-isolated examination definitions and scheduled sittings, linked to the existing academic class and subject structures. This phase establishes the assessment calendar and exam configuration foundation without prematurely implementing student enrolment, paper authoring, marking, or results.

## Scope

### Backend
1. Prisma domain models:
   - Examination: tenant, title, academic year/term, examination type, status, description, creator, timestamps.
   - ExaminationSubject: examination, subject, maximum marks, pass marks, duration, display order.
   - ExaminationClass: examination, class, optional schedule metadata.
   - ExaminationSession: examination subject, date/time, venue, status, optional instructions.
2. Tenant-safe unique constraints and foreign keys; prevent cross-tenant class/subject references.
3. NestJS module with DTO validation, service, controller and permission guards.
4. APIs:
   - Create/list/get/update/archive examination.
   - Add/remove subjects and target classes.
   - Schedule/update/cancel examination sessions.
   - Filter by status, academic year, class, subject and date range.
5. Permissions: `examination.read`, `examination.manage`; seed idempotently.
6. Migration, unit tests, API documentation and CI validation.

### Frontend
1. Examination list with search, filters, status and pagination.
2. Create/edit examination workflow.
3. Configure included subjects, marks, duration and target classes.
4. Schedule sessions with date/time and venue.
5. Examination details page with overview, subjects, classes and timetable.
6. Permission-aware actions and loading/empty/error states.
7. Component/API tests and CI validation.

## Explicitly out of scope (later phases)
- Student profiles, admissions and class enrolment.
- Question bank, paper builder and file uploads.
- Student attendance/seat allocation.
- Marks entry, moderation, grading and report cards.
These require student/enrolment foundations and will be planned as separate phases.

## Delivery sequence
- Commit 1: Prisma schema and tenant integrity constraints.
- Commit 2: SQL migration and migration verification notes.
- Commit 3: DTOs and validation.
- Commit 4: examination service and CRUD.
- Commit 5: subject/class assignment operations.
- Commit 6: session scheduling operations.
- Commit 7: controller, guards and permissions.
- Commit 8: seed updates and tests.
- Commit 9: API documentation and CI workflow.

## Acceptance criteria
- Every query and mutation is scoped to the active tenant.
- Cross-tenant subjects/classes cannot be attached.
- Marks constraints satisfy `0 <= passMarks <= maxMarks`.
- Session dates, durations and scheduling payloads are validated.
- Archived examinations cannot be modified or scheduled.
- List endpoints support optional pagination without changing legacy unpaginated behavior.
- Tests cover authorization, tenant isolation, constraints and lifecycle transitions.
- Prisma validation/generation, lint, tests, build and disposable PostgreSQL migration checks pass.

## Design decisions to confirm during implementation
- One examination may target multiple classes and subjects.
- Subject mark/duration configuration is per examination.
- A scheduled session is per examination-subject (not per student).
- All timestamps are stored consistently and displayed in the tenant's configured timezone.
- Academic year/term are labels for this slice until a dedicated academic calendar model exists.

## Merge / release
Open a PR targeting `dev`. Do not merge automatically. Require successful CI and review of the migration before merging.
