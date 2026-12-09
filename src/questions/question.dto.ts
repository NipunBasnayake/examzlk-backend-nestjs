import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsEnum, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';
import { QuestionDifficulty, QuestionType, QuestionStatus, QuestionReviewDecision } from '@prisma/client';

export class TopicDto {
  @IsUUID('4') subjectId!: string;
  @IsOptional() @IsUUID('4') parentId?: string;
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}
export class UpdateTopicDto {
  @IsOptional() @IsUUID('4') parentId?: string | null;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}
export class QuestionOptionDto {
  @IsString() @MinLength(1) @MaxLength(24) optionKey!: string;
  @IsObject() content!: Record<string, unknown>;
  @Type(() => Number) @IsInt() @Min(0) @Max(100) displayOrder!: number;
}
export class CreateQuestionDto {
  @IsUUID('4') subjectId!: string;
  @IsOptional() @IsUUID('4') topicId?: string;
  @IsString() @MinLength(2) @MaxLength(48) code!: string;
  @IsEnum(QuestionType) type!: QuestionType;
  @IsOptional() @IsEnum(QuestionDifficulty) difficulty?: QuestionDifficulty;
  @IsObject() stem!: Record<string, unknown>;
  @IsOptional() @IsObject() explanation?: Record<string, unknown>;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @ArrayUnique((option: QuestionOptionDto) => option.optionKey) @ValidateNested({ each: true }) @Type(() => QuestionOptionDto) options?: QuestionOptionDto[];
  @IsObject() answerKey!: Record<string, unknown>;
  @IsOptional() @IsObject() markingScheme?: Record<string, unknown>;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ArrayUnique() @IsString({ each: true }) tags?: string[];
}
export class UpdateQuestionDto {
  @IsOptional() @IsUUID('4') topicId?: string | null;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(48) code?: string;
  @IsOptional() @IsEnum(QuestionType) type?: QuestionType;
  @IsOptional() @IsEnum(QuestionDifficulty) difficulty?: QuestionDifficulty;
  @IsOptional() @IsObject() stem?: Record<string, unknown>;
  @IsOptional() @IsObject() explanation?: Record<string, unknown> | null;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @ArrayUnique((option: QuestionOptionDto) => option.optionKey) @ValidateNested({ each: true }) @Type(() => QuestionOptionDto) options?: QuestionOptionDto[];
  @IsOptional() @IsObject() answerKey?: Record<string, unknown>;
  @IsOptional() @IsObject() markingScheme?: Record<string, unknown> | null;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ArrayUnique() @IsString({ each: true }) tags?: string[];
}
export class ReviewQuestionDto {
  @IsEnum(QuestionReviewDecision) decision!: QuestionReviewDecision;
  @IsOptional() @IsString() @MaxLength(2000) comments?: string;
}
export class CreateQuestionAssetDto {
  @IsString() @MinLength(1) @MaxLength(500) storageKey!: string;
  @IsString() @MinLength(1) @MaxLength(255) fileName!: string;
  @IsString() @MinLength(3) @MaxLength(120) mimeType!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(25_000_000) sizeBytes!: number;
  @IsOptional() @IsString() @MaxLength(300) altText?: string;
}
export class QuestionListQueryDto {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsUUID('4') subjectId?: string;
  @IsOptional() @IsUUID('4') topicId?: string;
  @IsOptional() @IsEnum(QuestionType) type?: QuestionType;
  @IsOptional() @IsEnum(QuestionDifficulty) difficulty?: QuestionDifficulty;
  @IsOptional() @IsEnum(QuestionStatus) status?: QuestionStatus;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) page = 1;
  @Type(() => Number) @IsOptional() @IsInt() @Min(1) @Max(100) limit = 20;
}

export class ImportQuestionsDto {
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => CreateQuestionDto) questions!: CreateQuestionDto[];
}
