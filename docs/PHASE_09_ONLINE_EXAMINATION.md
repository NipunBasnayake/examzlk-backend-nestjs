# Phase 09 — Online Examination & Student Portal

Student endpoints (authenticated workspace context):
- GET /api/v1/student-exams — sessions available to active class enrolments.
- POST /api/v1/student-exams/sessions/:sessionId/start — start or resume the single permitted attempt.
- GET /api/v1/student-exams/attempts/:attemptId — recover attempt and saved answers.
- PUT /api/v1/student-exams/attempts/:attemptId/answers/:questionId — autosave one answer.
- POST /api/v1/student-exams/attempts/:attemptId/submit — finalize the attempt.

Security: tenant and membership scoped access; active student profile and class enrolment required; only READY papers; public question snapshots only; server-generated deadline; one attempt per student/session; answer upsert; conditional, repeat-safe submission; start and submit audit records.

Deployment: run prisma migrate deploy and prisma generate before deploying the API. Do not use db push in production. Ensure student workspace roles grant student.read.

Automated grading, result publication, proctoring, and invigilator monitoring are outside this release.