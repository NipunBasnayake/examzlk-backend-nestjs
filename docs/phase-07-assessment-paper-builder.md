# EXAMS.LK Phase 07 — Assessment Paper Builder

Target branch: `dev`

## Scope
- Tenant-scoped paper drafts linked to active workspace subjects.
- Select only approved questions from the paper's subject.
- Snapshot question code, type, difficulty, stem and options at insertion time. Answer keys and marking schemes are deliberately excluded.
- Configure per-question marks and optional section labels.
- Reorder and remove questions, calculate total marks, validate and publish papers.
- Duplicate papers into editable drafts and archive papers.
- Enforce workspace permissions and write correlation-aware audit records for mutations.

## API
- `GET /api/v1/papers` and `GET /api/v1/papers/:id`
- `POST /api/v1/papers`, `PATCH /api/v1/papers/:id`
- `POST /api/v1/papers/:id/questions`
- `PUT /api/v1/papers/:id/questions/order`
- `DELETE /api/v1/papers/:id/questions/:itemId`
- `POST /api/v1/papers/:id/validate`, `POST /api/v1/papers/:id/publish`
- `POST /api/v1/papers/:id/duplicate`, `DELETE /api/v1/papers/:id`

## Data integrity and security
- Composite tenant foreign keys bind papers to subjects and paper items to both papers and source questions.
- Draft-only mutation and publish validation.
- Maximum 100 questions per paper, 1–10,000 marks per question, and 1–1,440 minute duration.
- Question content is snapshotted, while answer keys remain protected by the existing question-answer permission.
- All endpoints require authenticated workspace context; action-specific permissions are checked server-side.

## Deployment
Run `npx prisma migrate deploy` before deploying the backend build. Seed the new permissions using `npm run prisma:seed`.
