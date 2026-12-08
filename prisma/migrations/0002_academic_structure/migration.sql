-- Phase 03: tenant-scoped academic structure
CREATE TYPE "AcademicEntityStatus" AS ENUM ('ACTIVE', 'ARCHIVED');

CREATE TABLE "Subject" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "description" VARCHAR(500),
  "status" "AcademicEntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Subject_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "AcademicClass" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "code" VARCHAR(32) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "gradeLevel" INTEGER,
  "academicYear" INTEGER,
  "description" VARCHAR(500),
  "status" "AcademicEntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AcademicClass_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ClassSubject" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "classId" UUID NOT NULL,
  "subjectId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ClassSubject_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subject_tenantId_id_key" ON "Subject"("tenantId", "id");
CREATE UNIQUE INDEX "Subject_tenantId_code_key" ON "Subject"("tenantId", "code");
CREATE INDEX "Subject_tenantId_status_name_idx" ON "Subject"("tenantId", "status", "name");
CREATE UNIQUE INDEX "AcademicClass_tenantId_id_key" ON "AcademicClass"("tenantId", "id");
CREATE UNIQUE INDEX "AcademicClass_tenantId_code_key" ON "AcademicClass"("tenantId", "code");
CREATE INDEX "AcademicClass_tenantId_status_academicYear_idx" ON "AcademicClass"("tenantId", "status", "academicYear");
CREATE UNIQUE INDEX "ClassSubject_tenantId_classId_subjectId_key" ON "ClassSubject"("tenantId", "classId", "subjectId");
CREATE INDEX "ClassSubject_tenantId_subjectId_idx" ON "ClassSubject"("tenantId", "subjectId");

ALTER TABLE "Subject" ADD CONSTRAINT "Subject_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AcademicClass" ADD CONSTRAINT "AcademicClass_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassSubject" ADD CONSTRAINT "ClassSubject_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassSubject" ADD CONSTRAINT "ClassSubject_tenantId_classId_fkey" FOREIGN KEY ("tenantId", "classId") REFERENCES "AcademicClass"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassSubject" ADD CONSTRAINT "ClassSubject_tenantId_subjectId_fkey" FOREIGN KEY ("tenantId", "subjectId") REFERENCES "Subject"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
