/** Port. Read-only list of the zones the company has. */
export abstract class ZoneCatalog {
  abstract has(zone: string): boolean;
}
