import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CurrentCampaign } from '../domain/advisor/current-campaign.js';
import { Campaign } from '../domain/value-object/campaign.value-object.js';

/** The current campaign is configured (CURRENT_CAMPAIGN), as the glossary says. */
@Injectable()
export class ConfigCurrentCampaign extends CurrentCampaign {
  private readonly campaign: Campaign;

  constructor(config: ConfigService) {
    super();
    this.campaign = Campaign.create(
      config.getOrThrow<string>('advisors.currentCampaign'),
    );
  }

  get(): Campaign {
    return this.campaign;
  }
}
