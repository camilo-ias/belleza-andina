import { Injectable } from '@nestjs/common';
import { ZoneCatalog } from '../domain/advisor/zone-catalog.js';
import { ADVISOR_ZONES } from './persistence/seed/advisors.seed.js';

/** The four zones of the statement. Adding a zone is a change here, not in the domain. */
@Injectable()
export class StaticZoneCatalog extends ZoneCatalog {
  private readonly zones = new Set(ADVISOR_ZONES);

  has(zone: string): boolean {
    return this.zones.has(zone);
  }
}
