-- Phase 05: tenant-scoped reusable question bank
CREATE TYPE "QuestionType" AS ENUM ('MCQ_SINGLE','MCQ_MULTIPLE','TRUE_FALSE','SHORT_ANSWER','STRUCTURED','ESSAY');
CREATE TYPE "QuestionDifficulty" AS ENUM ('EASY','MEDIUM','HARD');
CREATE TYPE "QuestionStatus" AS ENUM ('DRAFT','PENDING_REVIEW','APPROVED','REJECTED','ARCHIVED');
CREATE TYPE "QuestionReviewDecision" AS ENUM ('APPROVED','REJECTED');

CREATE TABLE "Topic" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "subjectId" UUID NOT NULL, "parentId" UUID,
 "name" VARCHAR(120) NOT NULL, "slug" VARCHAR(140) NOT NULL, "description" VARCHAR(500),
 "status" "AcademicEntityStatus" NOT NULL DEFAULT 'ACTIVE',
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Topic_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "Question" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "subjectId" UUID NOT NULL, "topicId" UUID,
 "createdByUserId" UUID NOT NULL, "code" VARCHAR(48) NOT NULL, "type" "QuestionType" NOT NULL,
 "difficulty" "QuestionDifficulty" NOT NULL DEFAULT 'MEDIUM', "status" "QuestionStatus" NOT NULL DEFAULT 'DRAFT',
 "stem" JSONB NOT NULL, "explanation" JSONB, "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "QuestionOption" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "questionId" UUID NOT NULL,
 "optionKey" VARCHAR(24) NOT NULL, "content" JSONB NOT NULL, "displayOrder" INTEGER NOT NULL DEFAULT 0,
 CONSTRAINT "QuestionOption_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "QuestionAnswer" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "questionId" UUID NOT NULL,
 "answerKey" JSONB NOT NULL, "explanation" JSONB, "markingScheme" JSONB,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "QuestionAnswer_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "QuestionVersion" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "questionId" UUID NOT NULL, "version" INTEGER NOT NULL,
 "snapshot" JSONB NOT NULL, "createdByUserId" UUID NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "QuestionVersion_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "QuestionAsset" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "questionId" UUID NOT NULL,
 "storageKey" VARCHAR(500) NOT NULL, "fileName" VARCHAR(255) NOT NULL, "mimeType" VARCHAR(120) NOT NULL,
 "sizeBytes" INTEGER NOT NULL, "altText" VARCHAR(300), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "QuestionAsset_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "QuestionTag" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "name" VARCHAR(48) NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "QuestionTag_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "QuestionTagAssignment" (
 "tenantId" UUID NOT NULL, "questionId" UUID NOT NULL, "tagId" UUID NOT NULL,
 CONSTRAINT "QuestionTagAssignment_pkey" PRIMARY KEY ("tenantId","questionId","tagId")
);
CREATE TABLE "QuestionReview" (
 "id" UUID NOT NULL, "tenantId" UUID NOT NULL, "questionId" UUID NOT NULL,
 "reviewerUserId" UUID NOT NULL, "decision" "QuestionReviewDecision" NOT NULL,
 "comments" VARCHAR(2000), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "QuestionReview_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Topic_tenantId_id_key" ON "Topic"("tenantId","id");
CREATE UNIQUE INDEX "Topic_tenantId_subjectId_slug_key" ON "Topic"("tenantId","subjectId","slug");
CREATE INDEX "Topic_tenantId_subjectId_status_idx" ON "Topic"("tenantId","subjectId","status");
CREATE INDEX "Topic_tenantId_parentId_idx" ON "Topic"("tenantId","parentId");
CREATE UNIQUE INDEX "Question_tenantId_id_key" ON "Question"("tenantId","id");
CREATE UNIQUE INDEX "Question_tenantId_code_key" ON "Question"("tenantId","code");
CREATE INDEX "Question_tenantId_status_subjectId_createdAt_idx" ON "Question"("tenantId","status","subjectId","createdAt");
CREATE INDEX "Question_tenantId_topicId_difficulty_idx" ON "Question"("tenantId","topicId","difficulty");
CREATE INDEX "Question_tenantId_type_difficulty_idx" ON "Question"("tenantId","type","difficulty");
CREATE UNIQUE INDEX "QuestionOption_tenantId_questionId_optionKey_key" ON "QuestionOption"("tenantId","questionId","optionKey");
CREATE INDEX "QuestionOption_tenantId_questionId_displayOrder_idx" ON "QuestionOption"("tenantId","questionId","displayOrder");
CREATE UNIQUE INDEX "QuestionAnswer_tenantId_questionId_key" ON "QuestionAnswer"("tenantId","questionId");
CREATE UNIQUE INDEX "QuestionVersion_tenantId_questionId_version_key" ON "QuestionVersion"("tenantId","questionId","version");
CREATE INDEX "QuestionVersion_tenantId_questionId_createdAt_idx" ON "QuestionVersion"("tenantId","questionId","createdAt");
CREATE INDEX "QuestionAsset_tenantId_questionId_idx" ON "QuestionAsset"("tenantId","questionId");
CREATE UNIQUE INDEX "QuestionTag_tenantId_id_key" ON "QuestionTag"("tenantId","id");
CREATE UNIQUE INDEX "QuestionTag_tenantId_name_key" ON "QuestionTag"("tenantId","name");
CREATE INDEX "QuestionTagAssignment_tenantId_tagId_idx" ON "QuestionTagAssignment"("tenantId","tagId");
CREATE INDEX "QuestionReview_tenantId_questionId_createdAt_idx" ON "QuestionReview"("tenantId","questionId","createdAt");

ALTER TABLE "Topic" ADD CONSTRAINT "Topic_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Topic" ADD CONSTRAINT "Topic_tenantId_subjectId_fkey" FOREIGN KEY ("tenantId","subjectId") REFERENCES "Subject"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Topic" ADD CONSTRAINT "Topic_tenantId_parentId_fkey" FOREIGN KEY ("tenantId","parentId") REFERENCES "Topic"("tenantId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_tenantId_subjectId_fkey" FOREIGN KEY ("tenantId","subjectId") REFERENCES "Subject"("tenantId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Question" ADD CONSTRAINT "Question_tenantId_topicId_fkey" FOREIGN KEY ("tenantId","topicId") REFERENCES "Topic"("tenantId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuestionOption" ADD CONSTRAINT "QuestionOption_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionOption" ADD CONSTRAINT "QuestionOption_tenantId_questionId_fkey" FOREIGN KEY ("tenantId","questionId") REFERENCES "Question"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionAnswer" ADD CONSTRAINT "QuestionAnswer_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionAnswer" ADD CONSTRAINT "QuestionAnswer_tenantId_questionId_fkey" FOREIGN KEY ("tenantId","questionId") REFERENCES "Question"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionVersion" ADD CONSTRAINT "QuestionVersion_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionVersion" ADD CONSTRAINT "QuestionVersion_tenantId_questionId_fkey" FOREIGN KEY ("tenantId","questionId") REFERENCES "Question"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionAsset" ADD CONSTRAINT "QuestionAsset_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionAsset" ADD CONSTRAINT "QuestionAsset_tenantId_questionId_fkey" FOREIGN KEY ("tenantId","questionId") REFERENCES "Question"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionTag" ADD CONSTRAINT "QuestionTag_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionTagAssignment" ADD CONSTRAINT "QuestionTagAssignment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionTagAssignment" ADD CONSTRAINT "QuestionTagAssignment_tenantId_questionId_fkey" FOREIGN KEY ("tenantId","questionId") REFERENCES "Question"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionTagAssignment" ADD CONSTRAINT "QuestionTagAssignment_tenantId_tagId_fkey" FOREIGN KEY ("tenantId","tagId") REFERENCES "QuestionTag"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionReview" ADD CONSTRAINT "QuestionReview_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuestionReview" ADD CONSTRAINT "QuestionReview_tenantId_questionId_fkey" FOREIGN KEY ("tenantId","questionId") REFERENCES "Question"("tenantId","id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Question" ADD CONSTRAINT "Question_code_length_check" CHECK (length(trim("code")) >= 2);
ALTER TABLE "QuestionAsset" ADD CONSTRAINT "QuestionAsset_size_check" CHECK ("sizeBytes" > 0);
