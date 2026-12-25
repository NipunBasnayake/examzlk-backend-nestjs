# Phase 10 — Examination Evaluation & Results

## Architecture review

The existing Phase 02–09 data model already provides the foundations required for evaluation:
- An `ExamAttempt` is tenant-scoped and linked to one student profile, scheduled session and immutable published paper.
- `PaperQuestion` holds the exact question snapshot and per-paper maximum marks.
- `ExamAttemptAnswer` stores the student's submitted response.
- `QuestionAnswer` stores the protected answer key and marking scheme separately from the student-delivered snapshot.
- Existing workspace permissions include `marking.manage` and `results.read`; Phase 10 adds `results.publish` so publication is a separate privileged action.

## Phase 10.1 delivered vertical slice

1. `ExamQuestionMark` persists a single mark per tenant / attempt / question, including feedback, marker identity, marking timestamp and whether it was auto-marked.
2. `ExamResult` persists aggregate marks, percentage and publication state.
3. The marking queue lists submitted attempts only and is always filtered by the authenticated tenant.
4. Objective auto-marking currently supports single-choice MCQ, multiple-choice MCQ and true/false. It compares normalized answer values and awards full or zero marks; no unsupported partial-credit assumptions are made.
5. Short-answer, structured and essay questions remain in the examiner's manual marking queue.
6. Every manual mark is validated against the maximum marks stored on the assigned paper.
7. Results remain `PENDING_MARKING` until every paper question has a mark, then become `READY`. Only a caller with `results.publish` can publish a ready result.
8. Published results are immutable through the marking endpoints. Students can retrieve only their own published results through their active tenant membership.

## API surface

- `GET /marking/queue` — submitted scripts for the current tenant.
- `GET /marking/attempts/:attemptId` — examiner view of question snapshots and student responses (never returns answer keys).
- `POST /marking/attempts/:attemptId/auto-grade` — grades supported objective items.
- `PUT /marking/attempts/:attemptId/questions/:questionId` — saves a manual mark and optional feedback.
- `POST /marking/attempts/:attemptId/publish` — publishes a complete result; requires `results.publish`.
- `GET /results` — published results for authorized workspace staff.
- `GET /results/me` — only the authenticated student's published results.

## Security and integrity decisions

- All reads and writes are tenant-filtered in the service layer and tenant relations are reinforced with composite foreign keys.
- Attempt and question membership is verified before a mark can be written.
- Submitted attempts only can be marked.
- Mark values must be non-negative and cannot exceed the question's configured maximum.
- A published result cannot be re-marked through these endpoints.
- Student results are scoped by `tenantId` and the current workspace `membershipId`, not a caller-supplied student ID.
- Audit events are written for auto-marking, manual marking and publication.

## Follow-up before production

- Run Prisma validation, migration deployment against a disposable PostgreSQL database, backend tests, lint and build.
- Confirm the exact answer-key JSON contract for every objective question subtype and add partial-credit policy only as an explicit product rule.
- Add marker assignment / moderation / second-marker workflows, grade boundaries, result amendments with immutable revision history, PDF transcript exports and aggregate analytics in subsequent Phase 10 increments.
- Add end-to-end tests using multiple tenants and students to verify isolation and publication permissions.