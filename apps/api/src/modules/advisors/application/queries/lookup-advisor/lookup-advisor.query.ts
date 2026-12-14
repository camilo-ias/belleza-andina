import { Query } from '@nestjs/cqrs';
import type { AdvisorLookupView } from '../../views/advisor-lookup.view.js';

export class LookupAdvisorQuery extends Query<AdvisorLookupView> {
  constructor(
    readonly documentType: string,
    readonly documentNumber: string,
  ) {
    super();
  }
}
