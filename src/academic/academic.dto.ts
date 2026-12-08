import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateSubjectDto {
  @IsString() @MinLength(2) @MaxLength(32) @Matches(/^[A-Za-z0-9_-]+$/) code!: string;
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}
export class UpdateSubjectDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}
export class CreateClassDto {
  @IsString() @MinLength(2) @MaxLength(32) @Matches(/^[A-Za-z0-9_-]+$/) code!: string;
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(13) gradeLevel?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear?: number;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsArray() @ArrayUnique() @IsUUID('4', { each: true }) subjectIds?: string[];
}
export class UpdateClassDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(13) gradeLevel?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear?: number;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsArray() @ArrayUnique() @IsUUID('4', { each: true }) subjectIds?: string[];
}
