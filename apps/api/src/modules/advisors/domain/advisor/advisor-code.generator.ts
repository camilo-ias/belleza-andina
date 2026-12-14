import type { AdvisorCode } from '../value-object/advisor-code.value-object.js';

/**
 * Port. Hands out the next advisor code. It must be safe under concurrency:
 * two calls never return the same code, and a code is never reused.
 */
export abstract class AdvisorCodeGenerator {
  abstract next(): Promise<AdvisorCode>;
}
