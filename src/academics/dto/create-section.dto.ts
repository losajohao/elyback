import { IsNotEmpty, IsString, IsUUID, Matches } from 'class-validator';

export class CreateSectionDto {
  @IsUUID()
  academicYearId!: string;

  @IsUUID()
  gradeId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  name!: string;
}
