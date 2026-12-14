import type { Advisor } from '../../domain/advisor/advisor.aggregate-root.js';
import type { Campaign } from '../../domain/value-object/campaign.value-object.js';
import type { AccountType } from '../../domain/value-object/account-details.value-object.js';

export interface NotRegisteredView {
  status: 'NOT_REGISTERED';
}

export interface ActiveAdvisorView {
  status: 'ACTIVE';
  code: string;
  firstNames: string;
}

/**
 * Enough to prefill the reentry form. The document, phone and account number
 * never leave in full: only their last four digits.
 */
export interface WithdrawnAdvisorView {
  status: 'WITHDRAWN';
  code: string;
  firstNames: string;
  lastNames: string;
  zone: string;
  mobilePhoneLast4: string;
  email: string | null;
  account: { bank: string; type: AccountType; last4: string };
  withdrawalCampaign: string;
  canReenter: boolean;
  earliestReentryCampaign: string;
}

export type AdvisorLookupView =
  NotRegisteredView | ActiveAdvisorView | WithdrawnAdvisorView;

export function toAdvisorLookupView(
  advisor: Advisor,
  currentCampaign: Campaign,
): ActiveAdvisorView | WithdrawnAdvisorView {
  if (advisor.status === 'ACTIVE') {
    return {
      status: 'ACTIVE',
      code: advisor.code.value,
      firstNames: advisor.firstNames.value,
    };
  }
  const { allowed, earliestCampaign } =
    advisor.evaluateReentry(currentCampaign);
  const { bank, type, last4 } = advisor.currentAccount().details;
  return {
    status: 'WITHDRAWN',
    code: advisor.code.value,
    firstNames: advisor.firstNames.value,
    lastNames: advisor.lastNames.value,
    zone: advisor.zone.value,
    mobilePhoneLast4: advisor.mobilePhone.last4,
    email: advisor.email,
    account: { bank, type, last4 },
    withdrawalCampaign: advisor.withdrawalCampaign!.value,
    canReenter: allowed,
    earliestReentryCampaign: earliestCampaign!.value,
  };
}
