import type { ZoneCatalog } from '../advisor/zone-catalog.js';
import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

/** A zone of the company. It must exist in the catalog. */
export class Zone {
  private constructor(readonly value: string) {}

  static create(raw: string, catalog: ZoneCatalog): Zone {
    const value = raw.trim();
    if (!catalog.has(value)) {
      throw new InvalidAdvisorFieldError('zona', 'La zona no existe');
    }
    return new Zone(value);
  }

  /** Rebuilds a zone that was stored, even if the catalog no longer lists it. */
  static restore(value: string): Zone {
    return new Zone(value);
  }

  equals(other: Zone): boolean {
    return this.value === other.value;
  }
}
