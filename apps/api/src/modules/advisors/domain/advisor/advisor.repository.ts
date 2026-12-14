import type { IdDocument } from '../value-object/id-document.value-object.js';
import type { Advisor } from './advisor.aggregate-root.js';

/**
 * Port. The application layer depends on this abstract class, and the module
 * binds it to an implementation.
 */
export abstract class AdvisorRepository {
  abstract findByDocument(document: IdDocument): Promise<Advisor | null>;

  /**
   * Inserts a new advisor. Throws DuplicateAdvisorError when the person
   * already has a code, even if another request created it a moment ago:
   * the check relies on a unique constraint, not on a prior lookup.
   */
  abstract add(advisor: Advisor): Promise<void>;

  /**
   * Updates an advisor that already exists (for example, a reentry). Only
   * succeeds if the stored version is still `advisor.version`; otherwise it
   * throws ConcurrentAdvisorUpdateError. It increments the stored version.
   */
  abstract save(advisor: Advisor): Promise<void>;
}
