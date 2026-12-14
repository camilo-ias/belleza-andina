import type { Advisor } from '../../domain/advisor/advisor.aggregate-root.js';
import type { AccountType } from '../../domain/value-object/account-details.value-object.js';

/** What the enrollment command returns, so the aggregate never leaves this layer. */
export interface EnrollmentView {
  code: string;
  status: 'ACTIVE';
  /** `true` when a withdrawn advisor came back, `false` for a new one. */
  reentry: boolean;
  enrollmentCampaign: string;
  account: { bank: string; type: AccountType; last4: string };
}

export function toEnrollmentView(
  advisor: Advisor,
  reentry: boolean,
): EnrollmentView {
  const { bank, type, last4 } = advisor.currentAccount().details;
  return {
    code: advisor.code.value,
    status: 'ACTIVE',
    reentry,
    enrollmentCampaign: advisor.enrollmentCampaign.value,
    account: { bank, type, last4 },
  };
}
