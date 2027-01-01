import { IsInt, IsNotEmpty, IsString, Matches } from 'class-validator';

export class CreateGradeDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  name!: string;

  @IsInt()
  position!: number;
}
