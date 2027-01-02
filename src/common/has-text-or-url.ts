import {
  ValidatorConstraint,
  type ValidationArguments,
  type ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'hasTextOrUrl', async: false })
export class HasTextOrUrl implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const input = args.object as { text?: unknown; url?: unknown };
    return (
      (typeof input.text === 'string' && input.text.trim().length > 0) ||
      (typeof input.url === 'string' && input.url.trim().length > 0)
    );
  }

  defaultMessage(): string {
    return 'Text, a URL, or both are required.';
  }
}
