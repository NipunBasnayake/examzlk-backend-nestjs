-- Phase 08: tenant-scoped student records and class enrolments
CREATE TYPE "StudentEnrollmentStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'WITHDRAWN');

CREATE TABLE "StudentProfile" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "membershipId" UUID NOT NULL,
  "studentNumber" VARCHAR(40) NOT NULL,
  "dateOfBirth" TIMESTAMP(3),
  "gender" VARCHAR(24),
  "guardianName" VARCHAR(120),
  "guardianPhone" VARCHAR(32),
  "address" VARCHAR(500),
  "notes" VARCHAR(1000),
  "status" "AcademicEntityStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentProfile_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudentClassEnrollment" (
  "id" UUID NOT NULL,
  "tenantId" UUID NOT NULL,
  "studentProfileId" UUID NOT NULL,
  "classId" UUID NOT NULL,
  "academicYear" INTEGER NOT NULL,
  "status" "StudentEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StudentClassEnrollment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentProfile_tenantId_id_key" ON "StudentProfile"("tenantId", "id");
CREATE UNIQUE INDEX "StudentProfile_tenantId_membershipId_key" ON "StudentProfile"("tenantId", "membershipId");
CREATE UNIQUE INDEX "StudentProfile_tenantId_studentNumber_key" ON "StudentProfile"("tenantId", "studentNumber");
CREATE INDEX "StudentProfile_tenantId_status_createdAt_idx" ON "StudentProfile"("tenantId", "status", "createdAt");

CREATE UNIQUE INDEX "StudentClassEnrollment_tenantId_studentProfileId_classId_academicYear_key"
ON "StudentClassEnrollment"("tenantId", "studentProfileId", "classId", "academicYear");
CREATE INDEX "StudentClassEnrollment_tenantId_classId_academicYear_status_idx"
ON "StudentClassEnrollment"("tenantId", "classId", "academicYear", "status");
CREATE INDEX "StudentClassEnrollment_tenantId_studentProfileId_status_idx"
ON "StudentClassEnrollment"("tenantId", "studentProfileId", "status");

ALTER TABLE "StudentProfile"
  ADD CONSTRAINT "StudentProfile_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentProfile"
  ADD CONSTRAINT "StudentProfile_tenantId_membershipId_fkey"
  FOREIGN KEY ("tenantId", "membershipId") REFERENCES "TenantMembership"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentClassEnrollment"
  ADD CONSTRAINT "StudentClassEnrollment_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentClassEnrollment"
  ADD CONSTRAINT "StudentClassEnrollment_tenantId_studentProfileId_fkey"
  FOREIGN KEY ("tenantId", "studentProfileId") REFERENCES "StudentProfile"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentClassEnrollment"
  ADD CONSTRAINT "StudentClassEnrollment_tenantId_classId_fkey"
  FOREIGN KEY ("tenantId", "classId") REFERENCES "AcademicClass"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;
