import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsDateString, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { ExaminationType } from '@prisma/client';

export class ExaminationSubjectDto {
  @IsUUID('4') subjectId!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(10000) maxMarks!: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(10000) passMarks!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(1440) durationMinutes!: number;
}
export class CreateExaminationDto {
  @IsString() @MinLength(2) @MaxLength(160) title!: string;
  @IsEnum(ExaminationType) type!: ExaminationType;
  @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear!: number;
  @IsOptional() @IsString() @MaxLength(40) term?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @IsArray() @ArrayUnique() @ValidateNested({ each: true }) @Type(() => ExaminationSubjectDto) subjects!: ExaminationSubjectDto[];
  @IsArray() @ArrayUnique() @IsUUID('4', { each: true }) classIds!: string[];
}
export class UpdateExaminationDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) title?: string;
  @IsOptional() @IsEnum(ExaminationType) type?: ExaminationType;
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear?: number;
  @IsOptional() @IsString() @MaxLength(40) term?: string;
  @IsOptional() @IsString() @MaxLength(1000) description?: string;
}
export class ConfigureExaminationDto {
  @IsArray() @ArrayUnique() @ValidateNested({ each: true }) @Type(() => ExaminationSubjectDto) subjects!: ExaminationSubjectDto[];
  @IsArray() @ArrayUnique() @IsUUID('4', { each: true }) classIds!: string[];
}
export class CreateSessionDto {
  @IsUUID('4') examinationSubjectId!: string;
  @IsOptional() @IsUUID('4') paperId?: string;
  @IsDateString() startsAt!: string;
  @IsDateString() endsAt!: string;
  @IsOptional() @IsString() @MaxLength(160) venue?: string;
  @IsOptional() @IsString() @MaxLength(1000) instructions?: string;
}
export class UpdateSessionDto {
  @IsOptional() @IsDateString() startsAt?: string;
  @IsOptional() @IsDateString() endsAt?: string;
  @IsOptional() @IsString() @MaxLength(160) venue?: string;
  @IsOptional() @IsString() @MaxLength(1000) instructions?: string;
}
