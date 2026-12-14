import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

/** `A-NNNNNN`. Identity of the advisor: assigned once, never reused. */
export class AdvisorCode {
  private static readonly FORMAT = /^A-\d{6}$/;

  private constructor(readonly value: string) {}

  static create(raw: string): AdvisorCode {
    const value = raw.trim();
    if (!AdvisorCode.FORMAT.test(value)) {
      throw new InvalidAdvisorFieldError(
        'codigo',
        'El código debe tener el formato A-NNNNNN',
      );
    }
    return new AdvisorCode(value);
  }

  /** Builds the code from the next value of the sequence. */
  static fromSequence(sequence: number): AdvisorCode {
    return AdvisorCode.create(`A-${String(sequence).padStart(6, '0')}`);
  }

  equals(other: AdvisorCode): boolean {
    return this.value === other.value;
  }
}
