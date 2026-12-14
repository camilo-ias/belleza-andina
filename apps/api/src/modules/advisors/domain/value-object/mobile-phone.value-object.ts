import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

/** Colombian mobile number: 10 digits starting with 3. */
export class MobilePhone {
  private static readonly FORMAT = /^3\d{9}$/;

  private constructor(readonly value: string) {}

  static create(raw: string): MobilePhone {
    const value = raw.trim();
    if (!MobilePhone.FORMAT.test(value)) {
      throw new InvalidAdvisorFieldError(
        'celular',
        'El celular debe tener 10 dígitos y empezar por 3',
      );
    }
    return new MobilePhone(value);
  }

  /** Only these digits may be shown or logged. */
  get last4(): string {
    return this.value.slice(-4);
  }

  equals(other: MobilePhone): boolean {
    return this.value === other.value;
  }
}
