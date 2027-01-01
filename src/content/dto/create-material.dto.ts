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
  type ValidationArguments,
  type ValidatorConstraintInterface,
  ValidatorConstraint,
} from 'class-validator';

@ValidatorConstraint({ name: 'hasMaterialContent', async: false })
class HasMaterialContent implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const input = args.object as { text?: unknown; url?: unknown };
    return (
      (typeof input.text === 'string' && input.text.trim().length > 0) ||
      (typeof input.url === 'string' && input.url.trim().length > 0)
    );
  }

  defaultMessage(): string {
    return 'A material must include text, a URL, or both.';
  }
}

export class CreateMaterialDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(200)
  @Validate(HasMaterialContent)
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
