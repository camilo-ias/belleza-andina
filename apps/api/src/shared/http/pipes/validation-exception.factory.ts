import { ValidationError } from 'class-validator';
import { ValidationException } from '../../exceptions/validation.exception.js';

function collectFieldErrors(
  errors: ValidationError[],
  parentPath = '',
): Record<string, string[]> {
  return errors.reduce<Record<string, string[]>>((fields, error) => {
    const path = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    if (error.constraints) fields[path] = Object.values(error.constraints);
    if (error.children?.length)
      Object.assign(fields, collectFieldErrors(error.children, path));
    return fields;
  }, {});
}

export function validationExceptionFactory(
  errors: ValidationError[],
): ValidationException {
  return new ValidationException('Validation failed', {
    details: { fields: collectFieldErrors(errors) },
  });
}
