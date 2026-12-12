import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { PaperStatus } from '@prisma/client';

export class CreatePaperDto {
  @IsUUID('4') subjectId!: string;
  @IsString() @MinLength(2) @MaxLength(160) title!: string;
  @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear!: number;
  @Type(() => Number) @IsInt() @Min(1) @Max(1440) durationMinutes!: number;
  @IsOptional() @IsString() @MaxLength(3000) instructions?: string;
}
export class UpdatePaperDto {
  @IsOptional() @IsUUID('4') subjectId?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) title?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(2000) @Max(2100) academicYear?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1440) durationMinutes?: number;
  @IsOptional() @IsString() @MaxLength(3000) instructions?: string | null;
}
export class PaperQuestionInputDto {
  @IsUUID('4') questionId!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(10000) marks!: number;
  @IsOptional() @IsString() @MaxLength(120) sectionTitle?: string;
}
export class AddPaperQuestionsDto {
  @IsArray() @ArrayMaxSize(100) @ArrayUnique((item: PaperQuestionInputDto) => item.questionId)
  @ValidateNested({ each: true }) @Type(() => PaperQuestionInputDto)
  questions!: PaperQuestionInputDto[];
}
export class PaperQuestionOrderDto {
  @IsUUID('4') id!: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(99) displayOrder!: number;
}
export class ReorderPaperQuestionsDto {
  @IsArray() @ArrayMaxSize(100) @ArrayUnique((item: PaperQuestionOrderDto) => item.id)
  @ValidateNested({ each: true }) @Type(() => PaperQuestionOrderDto)
  items!: PaperQuestionOrderDto[];
}
export class PaperListQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsEnum(PaperStatus) status?: PaperStatus;
  @IsOptional() @IsUUID('4') subjectId?: string;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(100) limit = 20;
}

export class UpdatePaperQuestionDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) marks?: number;
  @IsOptional() @IsString() @MaxLength(120) sectionTitle?: string | null;
}
