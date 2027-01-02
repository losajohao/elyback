import {
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class GradeSubmissionDto {
  @IsInt()
  @Min(0)
  @Max(20)
  grade!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string;

  // Fecha de la entrega que el profesor leyó: evita calificar otra distinta.
  @IsISO8601({ strict: true })
  submittedAt!: string;
}
