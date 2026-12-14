import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { Traced } from '../../../../../shared/observability/traced.decorator.js';
import { AdvisorRepository } from '../../../domain/advisor/advisor.repository.js';
import { CurrentCampaign } from '../../../domain/advisor/current-campaign.js';
import { IdDocument } from '../../../domain/value-object/id-document.value-object.js';
import {
  toAdvisorLookupView,
  type AdvisorLookupView,
} from '../../views/advisor-lookup.view.js';
import { LookupAdvisorQuery } from './lookup-advisor.query.js';

@QueryHandler(LookupAdvisorQuery)
export class LookupAdvisorHandler implements IQueryHandler<LookupAdvisorQuery> {
  constructor(
    private readonly advisors: AdvisorRepository,
    private readonly currentCampaign: CurrentCampaign,
  ) {}

  @Traced()
  async execute({
    documentType,
    documentNumber,
  }: LookupAdvisorQuery): Promise<AdvisorLookupView> {
    // An invalid document is rejected here with InvalidAdvisorFieldError.
    const document = IdDocument.create(documentType, documentNumber);

    const advisor = await this.advisors.findByDocument(document);
    if (!advisor) return { status: 'NOT_REGISTERED' };

    return toAdvisorLookupView(advisor, this.currentCampaign.get());
  }
}
