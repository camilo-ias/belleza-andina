import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

/** Colombia has no daylight saving time, so "today" is the same all year. */
const BUSINESS_TIME_ZONE = 'America/Bogota';
const ADULT_AGE = 18;

/** A real calendar date, stored as `YYYY-MM-DD`. */
export class BirthDate {
  private static readonly FORMAT = /^(\d{4})-(\d{2})-(\d{2})$/;

  private constructor(readonly value: string) {}

  static create(raw: string): BirthDate {
    const value = raw.trim();
    const match = BirthDate.FORMAT.exec(value);
    if (!match || !BirthDate.isRealDate(match)) {
      throw new InvalidAdvisorFieldError(
        'fechaNacimiento',
        'La fecha de nacimiento debe ser una fecha válida con formato AAAA-MM-DD',
      );
    }
    return new BirthDate(value);
  }

  private static isRealDate(match: RegExpExecArray): boolean {
    const [year, month, day] = [
      Number(match[1]),
      Number(match[2]),
      Number(match[3]),
    ];
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }

  /** She is at least 18 on the day `today` (calendar day in Colombia). */
  isAdult(today: Date): boolean {
    const [year, month, day] = this.value.split('-').map(Number);
    const eighteenth = new Date(Date.UTC(year + ADULT_AGE, month - 1, day));
    // Born on Feb 29: in a non-leap year she turns 18 on Mar 1.
    const turnsEighteen = eighteenth.toISOString().slice(0, 10);
    const todayText = today.toLocaleDateString('en-CA', {
      timeZone: BUSINESS_TIME_ZONE,
    });
    return todayText >= turnsEighteen;
  }

  equals(other: BirthDate): boolean {
    return this.value === other.value;
  }
}
