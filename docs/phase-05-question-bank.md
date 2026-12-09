# EXAMS.LK Phase 05 — Question Bank & Content Management

Status: Implemented on `phase-05/question-bank`
Base: `main` after merged Phase 03 and Phase 04.

## Backend scope
- Tenant-scoped hierarchical topics mapped to active subjects.
- Reusable question records with MCQ (single/multiple), true/false, short answer, structured and essay types.
- Structured JSON question stems and option content; answer keys and marking schemes stored separately from normal question reads.
- Difficulty and lifecycle states: draft, pending review, approved, rejected and archived.
- Tenant-safe tags, assets metadata, review history and immutable question-version snapshots.
- Search, filters, pagination, duplication, bulk JSON import and export.
- Workspace permissions for read/create/update/archive/review/answer access/import/export and topic management.

## Data model
`Topic`, `Question`, `QuestionOption`, `QuestionAnswer`, `QuestionVersion`, `QuestionAsset`, `QuestionTag`, `QuestionTagAssignment`, `QuestionReview`.

Migration: `0004_question_bank`.

## API
- `GET /api/v1/topics?subjectId=`
- `POST /api/v1/topics`, `PATCH /api/v1/topics/:id`, `DELETE /api/v1/topics/:id`
- `GET /api/v1/questions`, `POST /api/v1/questions`
- `GET /api/v1/questions/:id`, `PATCH /api/v1/questions/:id`, `DELETE /api/v1/questions/:id`
- `POST /api/v1/questions/:id/duplicate`
- `POST /api/v1/questions/:id/submit-review`, `POST /api/v1/questions/:id/review`
- `GET /api/v1/questions/review-queue`, `GET /api/v1/questions/:id/reviews`
- `GET /api/v1/questions/:id/answer`, `GET /api/v1/questions/:id/versions`
- `POST /api/v1/questions/:id/assets` (records metadata for an already-uploaded object)
- `POST /api/v1/questions/import`, `GET /api/v1/questions/export`

## Security
- Tenant identity is derived exclusively from authenticated workspace context.
- Subject and topic ownership is validated server-side.
- Answer keys and marking schemes are excluded from question list/detail responses and exposed only through `question.answer.read`.
- Review history requires `question.review`; version snapshots, which include historical answer keys, require both `question.review` and `question.answer.read`.
- Question versions preserve structured content, options, answer keys and tags.
- Import reports per-row failures rather than silently dropping invalid rows.

## Current limitations / integration notes
- Rich content is stored as editor-neutral JSON. A rich text/LaTeX editor and the object-storage upload/presigned URL provider are frontend/infrastructure integration work, not part of this API foundation.
- Export returns up to 1,000 questions and intentionally omits answer keys.
- Bulk import accepts up to 100 questions per request.
- Review permissions should be assigned only to trusted reviewers.

## Validation
Run Prisma validation/generation, PostgreSQL migration deployment, ESLint, Jest and NestJS build before merging. The feature branch is based directly on the current `main` branch.
