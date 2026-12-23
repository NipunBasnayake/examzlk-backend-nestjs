# Phase 09 acceptance test plan

1. Reject students without an active student profile or matching active class enrolment.
2. Reject sessions outside their scheduled window.
3. Reject attempts belonging to another student or tenant.
4. Do not deliver a draft/unpublished paper.
5. Verify student payloads never contain answer keys, explanations, or marking schemes.
6. Verify repeated start resumes one in-progress attempt.
7. Verify answer upsert and rejection of questions outside the selected paper.
8. Verify expired attempts reject further answer writes.
9. Verify repeated submission is safe and only one state transition occurs.
10. Verify the database uniqueness constraint prevents concurrent duplicate starts.
11. Run Prisma migration/client validation and complete PostgreSQL-backed CI before merge.