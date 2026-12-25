import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SaveQuestionMarkDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  awardedMarks!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string;
}
