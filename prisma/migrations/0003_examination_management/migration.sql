CREATE TYPE "ExaminationStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'COMPLETED', 'ARCHIVED');
CREATE TYPE "ExaminationType" AS ENUM ('TERM_TEST', 'MONTHLY_TEST', 'MODEL_PAPER', 'MOCK_EXAM', 'FINAL_EXAM', 'OTHER');
CREATE TYPE "ExaminationSessionStatus" AS ENUM ('SCHEDULED', 'CANCELLED', 'COMPLETED');

CREATE TABLE "Examination" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "type" "ExaminationType" NOT NULL DEFAULT 'TERM_TEST',
  "academicYear" INTEGER NOT NULL,
  "term" VARCHAR(40),
  "description" VARCHAR(1000),
  "status" "ExaminationStatus" NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Examination_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ExaminationSubject" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "examinationId" UUID NOT NULL,
  "subjectId" UUID NOT NULL,
  "maxMarks" INTEGER NOT NULL DEFAULT 100,
  "passMarks" INTEGER NOT NULL DEFAULT 40,
  "durationMinutes" INTEGER NOT NULL DEFAULT 60,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "ExaminationSubject_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ExaminationClass" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "examinationId" UUID NOT NULL,
  "classId" UUID NOT NULL,
  CONSTRAINT "ExaminationClass_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ExaminationSession" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "examinationSubjectId" UUID NOT NULL,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "venue" VARCHAR(160),
  "instructions" VARCHAR(1000),
  "status" "ExaminationSessionStatus" NOT NULL DEFAULT 'SCHEDULED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExaminationSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Examination_tenantId_id_key" ON "Examination"("tenantId", "id");
CREATE INDEX "Examination_tenantId_status_academicYear_idx" ON "Examination"("tenantId", "status", "academicYear");
CREATE INDEX "Examination_tenantId_createdAt_idx" ON "Examination"("tenantId", "createdAt");
CREATE UNIQUE INDEX "ExaminationSubject_tenantId_id_key" ON "ExaminationSubject"("tenantId", "id");
CREATE UNIQUE INDEX "ExaminationSubject_tenantId_examinationId_subjectId_key" ON "ExaminationSubject"("tenantId", "examinationId", "subjectId");
CREATE INDEX "ExaminationSubject_tenantId_subjectId_idx" ON "ExaminationSubject"("tenantId", "subjectId");
CREATE UNIQUE INDEX "ExaminationClass_tenantId_examinationId_classId_key" ON "ExaminationClass"("tenantId", "examinationId", "classId");
CREATE INDEX "ExaminationClass_tenantId_classId_idx" ON "ExaminationClass"("tenantId", "classId");
CREATE INDEX "ExaminationSession_tenantId_startsAt_status_idx" ON "ExaminationSession"("tenantId", "startsAt", "status");
CREATE INDEX "ExaminationSession_tenantId_examinationSubjectId_idx" ON "ExaminationSession"("tenantId", "examinationSubjectId");
ALTER TABLE "Examination" ADD CONSTRAINT "Examination_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExaminationSubject" ADD CONSTRAINT "ExaminationSubject_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExaminationSubject" ADD CONSTRAINT "ExaminationSubject_tenantId_examinationId_fkey" FOREIGN KEY ("tenantId", "examinationId") REFERENCES "Examination"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExaminationSubject" ADD CONSTRAINT "ExaminationSubject_tenantId_subjectId_fkey" FOREIGN KEY ("tenantId", "subjectId") REFERENCES "Subject"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ExaminationClass" ADD CONSTRAINT "ExaminationClass_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExaminationClass" ADD CONSTRAINT "ExaminationClass_tenantId_examinationId_fkey" FOREIGN KEY ("tenantId", "examinationId") REFERENCES "Examination"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExaminationClass" ADD CONSTRAINT "ExaminationClass_tenantId_classId_fkey" FOREIGN KEY ("tenantId", "classId") REFERENCES "AcademicClass"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ExaminationSession" ADD CONSTRAINT "ExaminationSession_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExaminationSession" ADD CONSTRAINT "ExaminationSession_tenantId_examinationSubjectId_fkey" FOREIGN KEY ("tenantId", "examinationSubjectId") REFERENCES "ExaminationSubject"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ExaminationSubject"
  ADD CONSTRAINT "ExaminationSubject_marks_check" CHECK ("maxMarks" > 0 AND "passMarks" >= 0 AND "passMarks" <= "maxMarks"),
  ADD CONSTRAINT "ExaminationSubject_duration_check" CHECK ("durationMinutes" > 0);
ALTER TABLE "ExaminationSession"
  ADD CONSTRAINT "ExaminationSession_time_range_check" CHECK ("endsAt" > "startsAt");
