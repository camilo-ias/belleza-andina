import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

const MAX_LENGTH = 254;
const FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The advisor keeps the email as a plain string, so this only checks the
 * format and returns it trimmed.
 */
export function validateEmail(raw: string): string {
  const value = raw.trim();
  if (value.length > MAX_LENGTH || !FORMAT.test(value)) {
    throw new InvalidAdvisorFieldError(
      'correo',
      'El correo no tiene un formato válido',
    );
  }
  return value;
}
