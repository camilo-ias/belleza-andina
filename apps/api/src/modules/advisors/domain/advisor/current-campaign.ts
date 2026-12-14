import type { Campaign } from '../value-object/campaign.value-object.js';

/** Port. The campaign configured in the system as the current one. */
export abstract class CurrentCampaign {
  abstract get(): Campaign;
}
