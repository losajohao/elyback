import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Validate,
} from 'class-validator';
import { HasTextOrUrl } from '../../common/has-text-or-url.js';

export class SubmitTaskDto {
  @IsOptional()
  @IsString()
  @MaxLength(20000)
  text?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @Matches(/^https?:\/\//i)
  url?: string;

  // Propiedad sin valor: class-validator necesita un campo no opcional donde
  // comprobar que llega texto, enlace o ambos.
  @Validate(HasTextOrUrl)
  private readonly content?: never;
}
