import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class CreateCourseDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  name!: string;
}
