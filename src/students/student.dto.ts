import { Type } from 'class-transformer';
import {
  IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID,
  Max, MaxLength, Min, MinLength,
} from 'class-validator';
import { AcademicEntityStatus, StudentEnrollmentStatus } from '@prisma/client';

export class CreateStudentDto {
  @IsUUID('4') membershipId!: string;
  @IsString() @MinLength(2) @MaxLength(40) studentNumber!: string;
  @IsOptional() @IsDateString() dateOfBirth?: string;
  @IsOptional() @IsString() @MaxLength(24) gender?: string;
  @IsOptional() @IsString() @MaxLength(120) guardianName?: string;
  @IsOptional() @IsString() @MaxLength(32) guardianPhone?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class UpdateStudentDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(40) studentNumber?: string;
  @IsOptional() @IsDateString() dateOfBirth?: string | null;
  @IsOptional() @IsString() @MaxLength(24) gender?: string | null;
  @IsOptional() @IsString() @MaxLength(120) guardianName?: string | null;
  @IsOptional() @IsString() @MaxLength(32) guardianPhone?: string | null;
  @IsOptional() @IsString() @MaxLength(500) address?: string | null;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string | null;
  @IsOptional() @IsEnum(AcademicEntityStatus) status?: AcademicEntityStatus;
}

export class StudentListQueryDto {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsUUID('4') classId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

export class CreateStudentEnrollmentDto {
  @IsUUID('4') classId!: string;
  @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear!: number;
}

export class UpdateStudentEnrollmentDto {
  @IsEnum(StudentEnrollmentStatus) status!: StudentEnrollmentStatus;
}

export class EligibleStudentMembershipQueryDto {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
}
