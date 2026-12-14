import { InvalidCampaignError } from '../advisor/advisor.errors.js';

/**
 * Commercial period of 21 days, identified as `YYYY-CC`. There are 18 per
 * year: after 2026-18 comes 2027-01.
 *
 * Arithmetic works on an absolute index (`year * 18 + (number - 1)`), so
 * crossing a year boundary needs no special case.
 */
export class Campaign {
  static readonly PER_YEAR = 18;
  private static readonly FORMAT = /^(\d{4})-(\d{2})$/;

  private constructor(
    readonly year: number,
    readonly number: number,
  ) {}

  static create(raw: string): Campaign {
    const match = Campaign.FORMAT.exec(raw.trim());
    if (!match) {
      throw new InvalidCampaignError(
        `Campaign must have the format YYYY-CC, received "${raw}"`,
      );
    }
    return Campaign.of(Number(match[1]), Number(match[2]));
  }

  static of(year: number, number: number): Campaign {
    if (!Number.isInteger(year) || year < 1) {
      throw new InvalidCampaignError(`Invalid campaign year: ${year}`);
    }
    if (!Number.isInteger(number) || number < 1 || number > Campaign.PER_YEAR) {
      throw new InvalidCampaignError(
        `Campaign number must be between 1 and ${Campaign.PER_YEAR}, received ${number}`,
      );
    }
    return new Campaign(year, number);
  }

  private static fromOrdinal(ordinal: number): Campaign {
    return Campaign.of(
      Math.floor(ordinal / Campaign.PER_YEAR),
      (ordinal % Campaign.PER_YEAR) + 1,
    );
  }

  /** The `YYYY-CC` text, as stored and exchanged with the API. */
  get value(): string {
    return `${this.year}-${String(this.number).padStart(2, '0')}`;
  }

  private get ordinal(): number {
    return this.year * Campaign.PER_YEAR + (this.number - 1);
  }

  /** The campaign `count` campaigns after this one (before it if negative). */
  plus(count: number): Campaign {
    return Campaign.fromOrdinal(this.ordinal + count);
  }

  next(): Campaign {
    return this.plus(1);
  }

  /** Negative if this one is earlier, zero if equal, positive if later. */
  compareTo(other: Campaign): number {
    return this.ordinal - other.ordinal;
  }

  equals(other: Campaign): boolean {
    return this.ordinal === other.ordinal;
  }
}
