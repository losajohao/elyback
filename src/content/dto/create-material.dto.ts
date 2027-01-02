import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  Validate,
} from 'class-validator';
import { HasTextOrUrl } from '../../common/has-text-or-url.js';

export class CreateMaterialDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(200)
  @Validate(HasTextOrUrl)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000)
  text?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(/^https?:\/\//i)
  url?: string;

  @IsInt()
  @Min(0)
  @Max(10000)
  position!: number;
}
