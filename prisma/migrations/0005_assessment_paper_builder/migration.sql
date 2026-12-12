-- Phase 07: tenant-scoped assessment paper builder
CREATE TYPE "PaperStatus" AS ENUM ('DRAFT', 'READY', 'ARCHIVED');

CREATE TABLE "Paper" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "subjectId" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "academicYear" INTEGER NOT NULL,
  "instructions" VARCHAR(3000),
  "durationMinutes" INTEGER NOT NULL DEFAULT 60,
  "status" "PaperStatus" NOT NULL DEFAULT 'DRAFT',
  "createdByUserId" UUID NOT NULL,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Paper_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Paper_academicYear_check" CHECK ("academicYear" BETWEEN 2000 AND 2100),
  CONSTRAINT "Paper_durationMinutes_check" CHECK ("durationMinutes" BETWEEN 1 AND 1440)
);

CREATE TABLE "PaperQuestion" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "paperId" UUID NOT NULL,
  "questionId" UUID NOT NULL,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "marks" INTEGER NOT NULL,
  "sectionTitle" VARCHAR(120),
  "sourceQuestionVersion" INTEGER NOT NULL,
  "questionSnapshot" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaperQuestion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PaperQuestion_marks_check" CHECK ("marks" BETWEEN 1 AND 10000),
  CONSTRAINT "PaperQuestion_displayOrder_check" CHECK ("displayOrder" >= 0),
  CONSTRAINT "PaperQuestion_sourceVersion_check" CHECK ("sourceQuestionVersion" >= 1)
);

CREATE UNIQUE INDEX "Paper_tenantId_id_key" ON "Paper"("tenantId", "id");
CREATE INDEX "Paper_tenantId_status_academicYear_idx" ON "Paper"("tenantId", "status", "academicYear");
CREATE INDEX "Paper_tenantId_subjectId_createdAt_idx" ON "Paper"("tenantId", "subjectId", "createdAt");
CREATE UNIQUE INDEX "PaperQuestion_tenantId_paperId_questionId_key" ON "PaperQuestion"("tenantId", "paperId", "questionId");
CREATE INDEX "PaperQuestion_tenantId_paperId_displayOrder_idx" ON "PaperQuestion"("tenantId", "paperId", "displayOrder");
CREATE INDEX "PaperQuestion_tenantId_questionId_idx" ON "PaperQuestion"("tenantId", "questionId");

ALTER TABLE "Paper" ADD CONSTRAINT "Paper_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Paper" ADD CONSTRAINT "Paper_tenantId_subjectId_fkey" FOREIGN KEY ("tenantId", "subjectId") REFERENCES "Subject"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaperQuestion" ADD CONSTRAINT "PaperQuestion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaperQuestion" ADD CONSTRAINT "PaperQuestion_tenantId_paperId_fkey" FOREIGN KEY ("tenantId", "paperId") REFERENCES "Paper"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaperQuestion" ADD CONSTRAINT "PaperQuestion_tenantId_questionId_fkey" FOREIGN KEY ("tenantId", "questionId") REFERENCES "Question"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
