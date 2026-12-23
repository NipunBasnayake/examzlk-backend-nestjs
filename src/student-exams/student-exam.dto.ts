import { IsDefined, IsObject } from 'class-validator';
export class SaveExamAnswerDto {
  @IsDefined()
  @IsObject()
  answer!: Record<string, unknown>;
}