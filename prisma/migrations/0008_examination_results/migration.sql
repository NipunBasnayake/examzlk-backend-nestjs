CREATE TYPE "ExamResultStatus" AS ENUM ('PENDING_MARKING', 'READY', 'PUBLISHED');

CREATE TABLE "ExamResult" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "attemptId" UUID NOT NULL,
  "totalMarks" DOUBLE PRECISION NOT NULL,
  "awardedMarks" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "percentage" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "status" "ExamResultStatus" NOT NULL DEFAULT 'PENDING_MARKING',
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExamResult_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ExamResult_totalMarks_check" CHECK ("totalMarks" >= 0),
  CONSTRAINT "ExamResult_awardedMarks_check" CHECK ("awardedMarks" >= 0 AND "awardedMarks" <= "totalMarks"),
  CONSTRAINT "ExamResult_percentage_check" CHECK ("percentage" >= 0 AND "percentage" <= 100)
);

CREATE TABLE "ExamQuestionMark" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "attemptId" UUID NOT NULL,
  "questionId" UUID NOT NULL,
  "awardedMarks" DOUBLE PRECISION NOT NULL,
  "feedback" VARCHAR(2000),
  "autoMarked" BOOLEAN NOT NULL DEFAULT false,
  "markerUserId" TEXT,
  "markedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExamQuestionMark_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ExamQuestionMark_awardedMarks_check" CHECK ("awardedMarks" >= 0)
);

CREATE UNIQUE INDEX "ExamResult_tenantId_id_key" ON "ExamResult"("tenantId", "id");
CREATE UNIQUE INDEX "ExamResult_tenantId_attemptId_key" ON "ExamResult"("tenantId", "attemptId");
CREATE INDEX "ExamResult_tenantId_status_updatedAt_idx" ON "ExamResult"("tenantId", "status", "updatedAt");
CREATE UNIQUE INDEX "ExamQuestionMark_tenantId_attemptId_questionId_key" ON "ExamQuestionMark"("tenantId", "attemptId", "questionId");
CREATE INDEX "ExamQuestionMark_tenantId_attemptId_markedAt_idx" ON "ExamQuestionMark"("tenantId", "attemptId", "markedAt");

ALTER TABLE "ExamResult" ADD CONSTRAINT "ExamResult_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamResult" ADD CONSTRAINT "ExamResult_tenantId_attemptId_fkey" FOREIGN KEY ("tenantId", "attemptId") REFERENCES "ExamAttempt"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamQuestionMark" ADD CONSTRAINT "ExamQuestionMark_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamQuestionMark" ADD CONSTRAINT "ExamQuestionMark_tenantId_attemptId_fkey" FOREIGN KEY ("tenantId", "attemptId") REFERENCES "ExamAttempt"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
