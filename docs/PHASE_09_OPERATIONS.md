# Phase 09 operations

Deploy the new migration with the standard database release process, regenerate Prisma Client, and deploy the API. Confirm the ExamAttempt and ExamAttemptAnswer tables and ExamAttemptStatus enum exist.

Student eligibility requires an active workspace membership, active StudentProfile, and active StudentClassEnrollment for the examination academic year. The selected workspace must grant student.read.

Review exam_attempt.start and exam_attempt.submit audit records. Monitor conflicts for duplicate starts and writes after expiry.

This release persists and finalizes answers. Automated grading, result publication, proctoring, and invigilator monitoring are separate future work.