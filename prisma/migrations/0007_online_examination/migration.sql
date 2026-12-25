CREATE TYPE "ExamAttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'EXPIRED');
CREATE TABLE "ExamAttempt" ("id" UUID NOT NULL,"tenantId" UUID NOT NULL,"studentProfileId" UUID NOT NULL,"examinationSessionId" UUID NOT NULL,"paperId" UUID NOT NULL,"status" "ExamAttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',"startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"expiresAt" TIMESTAMP(3) NOT NULL,"submittedAt" TIMESTAMP(3),"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "ExamAttempt_pkey" PRIMARY KEY ("id"),CONSTRAINT "ExamAttempt_expiry_check" CHECK ("expiresAt" > "startedAt"));
CREATE TABLE "ExamAttemptAnswer" ("id" UUID NOT NULL,"tenantId" UUID NOT NULL,"attemptId" UUID NOT NULL,"questionId" UUID NOT NULL,"answer" JSONB NOT NULL,"savedAt" TIMESTAMP(3) NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "ExamAttemptAnswer_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "ExaminationSession_tenantId_id_key" ON "ExaminationSession"("tenantId","id");
CREATE UNIQUE INDEX "ExamAttempt_tenantId_id_key" ON "ExamAttempt"("tenantId","id");
CREATE UNIQUE INDEX "ExamAttempt_tenantId_studentProfileId_examinationSessionId_key" ON "ExamAttempt"("tenantId","studentProfileId","examinationSessionId");
CREATE INDEX "ExamAttempt_tenantId_studentProfileId_status_idx" ON "ExamAttempt"("tenantId","studentProfileId","status");
CREATE INDEX "ExamAttempt_tenantId_expiresAt_status_idx" ON "ExamAttempt"("tenantId","expiresAt","status");
CREATE UNIQUE INDEX "ExamAttemptAnswer_tenantId_attemptId_questionId_key" ON "ExamAttemptAnswer"("tenantId","attemptId","questionId");
CREATE INDEX "ExamAttemptAnswer_tenantId_attemptId_savedAt_idx" ON "ExamAttemptAnswer"("tenantId","attemptId","savedAt");
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_tenantId_studentProfileId_fkey" FOREIGN KEY ("tenantId","studentProfileId") REFERENCES "StudentProfile"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_tenantId_examinationSessionId_fkey" FOREIGN KEY ("tenantId","examinationSessionId") REFERENCES "ExaminationSession"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamAttempt" ADD CONSTRAINT "ExamAttempt_tenantId_paperId_fkey" FOREIGN KEY ("tenantId","paperId") REFERENCES "Paper"("tenantId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ExamAttemptAnswer" ADD CONSTRAINT "ExamAttemptAnswer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExamAttemptAnswer" ADD CONSTRAINT "ExamAttemptAnswer_tenantId_attemptId_fkey" FOREIGN KEY ("tenantId","attemptId") REFERENCES "ExamAttempt"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bind each scheduled online session to the exact published paper it delivers.
ALTER TABLE "ExaminationSession" ADD COLUMN "paperId" UUID;
CREATE INDEX "ExaminationSession_tenantId_paperId_idx" ON "ExaminationSession"("tenantId", "paperId");
ALTER TABLE "ExaminationSession" ADD CONSTRAINT "ExaminationSession_tenantId_paperId_fkey" FOREIGN KEY ("tenantId", "paperId") REFERENCES "Paper"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
