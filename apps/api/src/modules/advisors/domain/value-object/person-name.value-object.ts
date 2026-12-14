import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

/** First names or last names: 2 to 60 letters, spaces, accents, ñ and apostrophes. */
export class PersonName {
  static readonly MIN_LENGTH = 2;
  static readonly MAX_LENGTH = 60;
  private static readonly ALLOWED = /^[\p{L}' ]+$/u;

  private constructor(readonly value: string) {}

  /** `field` is the request field (`nombres` or `apellidos`), used in the error. */
  static create(raw: string, field: string): PersonName {
    const value = raw.trim().replace(/\s+/g, ' ');
    if (
      value.length < PersonName.MIN_LENGTH ||
      value.length > PersonName.MAX_LENGTH
    ) {
      throw new InvalidAdvisorFieldError(
        field,
        `Debe tener de ${PersonName.MIN_LENGTH} a ${PersonName.MAX_LENGTH} caracteres`,
      );
    }
    if (!PersonName.ALLOWED.test(value)) {
      throw new InvalidAdvisorFieldError(
        field,
        'Solo puede contener letras, espacios, tildes, ñ y apóstrofo',
      );
    }
    return new PersonName(value);
  }

  equals(other: PersonName): boolean {
    return this.value === other.value;
  }
}
