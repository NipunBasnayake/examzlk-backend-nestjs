# Phase 09 security checklist

- [x] Tenant and authenticated membership scope every attempt operation.
- [x] Require an active student profile and active enrolment in a target class/year.
- [x] Unique tenant/student/session attempt constraint.
- [x] Server-generated start and expiry timestamps.
- [x] Deadline is capped by paper duration and scheduled session end.
- [x] Deliver published paper question snapshots only.
- [x] Exclude answer keys and marking schemes from student serialization.
- [x] Autosave is an upsert for one attempt/question pair.
- [x] Expired attempts reject further writes.
- [x] Submission is a conditional and repeat-safe transition.
- [x] Audit start and submission events.
- [ ] Run migration and generated Prisma Client validation in CI before merge.
- [ ] Run PostgreSQL integration tests before production rollout.