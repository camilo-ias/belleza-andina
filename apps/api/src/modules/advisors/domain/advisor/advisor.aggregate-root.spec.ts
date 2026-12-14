import { AccountDetails } from '../value-object/account-details.value-object.js';
import { AdvisorCode } from '../value-object/advisor-code.value-object.js';
import { BirthDate } from '../value-object/birth-date.value-object.js';
import { Campaign } from '../value-object/campaign.value-object.js';
import { IdDocument } from '../value-object/id-document.value-object.js';
import { MobilePhone } from '../value-object/mobile-phone.value-object.js';
import { PersonName } from '../value-object/person-name.value-object.js';
import { Zone } from '../value-object/zone.value-object.js';
import { Advisor, type EnrollmentData } from './advisor.aggregate-root.js';
import {
  AdvisorAlreadyActiveError,
  AdvisorUnderageError,
  InvalidAdvisorFieldError,
  ReentryNotAllowedYetError,
} from './advisor.errors.js';
import { CommissionAccount } from './commission-account.entity.js';
import { ZoneCatalog } from './zone-catalog.js';

class FixedZones extends ZoneCatalog {
  has(zone: string): boolean {
    return ['ANT-03', 'ANT-07', 'VAL-02', 'CUN-11'].includes(zone);
  }
}

const zones = new FixedZones();
const campaign = Campaign.create;
const NOW = new Date('2027-01-10T12:00:00-05:00');

function enrollmentData(overrides: Partial<EnrollmentData> = {}) {
  return {
    document: IdDocument.create('CC', '1036654321'),
    firstNames: PersonName.create('Luz Dary', 'nombres'),
    lastNames: PersonName.create('Restrepo Gil', 'apellidos'),
    birthDate: BirthDate.create('1985-03-14'),
    mobilePhone: MobilePhone.create('3104567890'),
    email: 'luzdary.r@correo.co',
    zone: Zone.create('ANT-07', zones),
    account: AccountDetails.create('NEQUI', 'WALLET', '3104567890'),
    ...overrides,
  } satisfies EnrollmentData;
}

/** Gloria Arango: withdrawn in 2026-16, from the seed data. */
function withdrawnAdvisor(withdrawalCampaign = '2026-16') {
  return Advisor.restore({
    code: AdvisorCode.create('A-098112'),
    document: IdDocument.create('CC', '43512987'),
    firstNames: PersonName.create('Gloria Inés', 'nombres'),
    lastNames: PersonName.create('Arango Mesa', 'apellidos'),
    birthDate: BirthDate.create('1971-08-02'),
    mobilePhone: MobilePhone.create('3112347781'),
    email: null,
    zone: Zone.create('ANT-03', zones),
    status: 'WITHDRAWN',
    enrollmentCampaign: campaign('2017-11'),
    withdrawalCampaign: campaign(withdrawalCampaign),
    reentryCampaign: null,
    accounts: [
      CommissionAccount.create(
        AccountDetails.create('BANCOLOMBIA', 'SAVINGS', '24518934410'),
      ),
    ],
    version: 4,
  });
}

const sameNamesAndZone = () => ({
  firstNames: PersonName.create('Gloria Inés', 'nombres'),
  lastNames: PersonName.create('Arango Mesa', 'apellidos'),
  zone: Zone.create('ANT-03', zones),
});

describe('Advisor.enroll', () => {
  it('creates an active advisor with one current account', () => {
    const advisor = Advisor.enroll(
      enrollmentData(),
      AdvisorCode.create('A-121892'),
      campaign('2027-01'),
      NOW,
    );

    expect(advisor.status).toBe('ACTIVE');
    expect(advisor.code.value).toBe('A-121892');
    expect(advisor.version).toBe(0);
    expect(advisor.enrollmentCampaign.value).toBe('2027-01');
    expect(advisor.withdrawalCampaign).toBeNull();
    expect(advisor.reentryCampaign).toBeNull();
    expect(advisor.accounts).toHaveLength(1);
    expect(advisor.currentAccount().details.last4).toBe('7890');
  });

  it('rejects a person under 18 on the day of enrollment', () => {
    expect(() =>
      Advisor.enroll(
        enrollmentData({ birthDate: BirthDate.create('2009-02-01') }),
        AdvisorCode.create('A-121892'),
        campaign('2027-01'),
        NOW,
      ),
    ).toThrow(AdvisorUnderageError);
  });
});

describe('Advisor.evaluateReentry', () => {
  it('allows reentry from the third campaign after the withdrawal', () => {
    const result = withdrawnAdvisor('2026-16').evaluateReentry(
      campaign('2027-01'),
    );

    expect(result.allowed).toBe(true);
    expect(result.earliestCampaign?.value).toBe('2027-01');
  });

  it('does not allow it one campaign too early', () => {
    const result = withdrawnAdvisor('2026-17').evaluateReentry(
      campaign('2027-01'),
    );

    expect(result.allowed).toBe(false);
    expect(result.earliestCampaign?.value).toBe('2027-02');
  });

  it('allows it long after the withdrawal', () => {
    expect(
      withdrawnAdvisor('2025-09').evaluateReentry(campaign('2027-01')).allowed,
    ).toBe(true);
  });

  it('is not applicable to an active advisor', () => {
    const advisor = Advisor.enroll(
      enrollmentData(),
      AdvisorCode.create('A-121892'),
      campaign('2027-01'),
      NOW,
    );

    expect(advisor.evaluateReentry(campaign('2027-01'))).toEqual({
      allowed: false,
      earliestCampaign: null,
    });
  });
});

describe('Advisor.reenter', () => {
  it('keeps the code and becomes active, recording the reentry campaign', () => {
    const advisor = withdrawnAdvisor();

    advisor.reenter(sameNamesAndZone(), campaign('2027-01'), NOW);

    expect(advisor.status).toBe('ACTIVE');
    expect(advisor.code.value).toBe('A-098112');
    expect(advisor.reentryCampaign?.value).toBe('2027-01');
    expect(advisor.withdrawalCampaign?.value).toBe('2026-16');
  });

  it('does not touch the version: the repository owns it', () => {
    const advisor = withdrawnAdvisor();

    advisor.reenter(sameNamesAndZone(), campaign('2027-01'), NOW);

    expect(advisor.version).toBe(4);
  });

  it('keeps the phone, email and account when they are omitted', () => {
    const advisor = withdrawnAdvisor();
    const account = advisor.currentAccount();

    advisor.reenter(sameNamesAndZone(), campaign('2027-01'), NOW);

    expect(advisor.mobilePhone.value).toBe('3112347781');
    expect(advisor.email).toBeNull();
    expect(advisor.accounts).toHaveLength(1);
    expect(advisor.currentAccount()).toBe(account);
  });

  it('applies the corrections that are sent', () => {
    const advisor = withdrawnAdvisor();

    advisor.reenter(
      {
        ...sameNamesAndZone(),
        zone: Zone.create('VAL-02', zones),
        mobilePhone: MobilePhone.create('3001112233'),
        email: 'gloria@correo.co',
      },
      campaign('2027-01'),
      NOW,
    );

    expect(advisor.zone.value).toBe('VAL-02');
    expect(advisor.mobilePhone.value).toBe('3001112233');
    expect(advisor.email).toBe('gloria@correo.co');
  });

  it('can clear the email by sending null', () => {
    const advisor = withdrawnAdvisor();
    advisor.reenter(
      { ...sameNamesAndZone(), email: 'gloria@correo.co' },
      campaign('2027-01'),
      NOW,
    );
    const second = withdrawnAdvisor();

    second.reenter(
      { ...sameNamesAndZone(), email: null },
      campaign('2027-01'),
      NOW,
    );

    expect(second.email).toBeNull();
  });

  it('keeps the old account as history when a new one is sent', () => {
    const advisor = withdrawnAdvisor();
    const old = advisor.currentAccount();

    advisor.reenter(
      {
        ...sameNamesAndZone(),
        account: AccountDetails.create(
          'DAVIVIENDA',
          'SAVINGS',
          '0550488812345',
        ),
      },
      campaign('2027-01'),
      NOW,
    );

    expect(advisor.accounts).toHaveLength(2);
    expect(old.isCurrent).toBe(false);
    expect(old.replacedAt).toBe(NOW);
    expect(advisor.currentAccount().details.bank).toBe('DAVIVIENDA');
    expect(advisor.accounts.filter((a) => a.isCurrent)).toHaveLength(1);
  });

  it('rejects an active advisor', () => {
    const advisor = withdrawnAdvisor();
    advisor.reenter(sameNamesAndZone(), campaign('2027-01'), NOW);

    expect(() =>
      advisor.reenter(sameNamesAndZone(), campaign('2027-01'), NOW),
    ).toThrow(AdvisorAlreadyActiveError);
  });

  it('rejects a withdrawn advisor who cannot return yet', () => {
    const advisor = withdrawnAdvisor('2026-17');

    expect(() =>
      advisor.reenter(sameNamesAndZone(), campaign('2027-01'), NOW),
    ).toThrow(ReentryNotAllowedYetError);
    expect(advisor.status).toBe('WITHDRAWN');
  });
});

describe('Advisor.restore', () => {
  it('rejects an advisor without a current account', () => {
    const account = CommissionAccount.create(
      AccountDetails.create('NEQUI', 'WALLET', '3104567890'),
    );
    account.replace();

    expect(() =>
      Advisor.restore({
        ...withdrawnAdvisorProps(),
        accounts: [account],
      }),
    ).toThrow(/exactly one current account/);
  });
});

function withdrawnAdvisorProps() {
  const advisor = withdrawnAdvisor();
  return {
    code: advisor.code,
    document: advisor.document,
    firstNames: advisor.firstNames,
    lastNames: advisor.lastNames,
    birthDate: advisor.birthDate,
    mobilePhone: advisor.mobilePhone,
    email: advisor.email,
    zone: advisor.zone,
    status: advisor.status,
    enrollmentCampaign: advisor.enrollmentCampaign,
    withdrawalCampaign: advisor.withdrawalCampaign,
    reentryCampaign: advisor.reentryCampaign,
    accounts: [...advisor.accounts],
    version: advisor.version,
  };
}

describe('value objects used by the advisor', () => {
  it('validates the document by type', () => {
    expect(() => IdDocument.create('CC', '0123456')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(() => IdDocument.create('CE', '12345678')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(() => IdDocument.create('PPT', '123456')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(IdDocument.create('CE', '7712345').last4).toBe('2345');
  });

  it('validates the account by type', () => {
    expect(() =>
      AccountDetails.create('NEQUI', 'SAVINGS', '123456789'),
    ).toThrow(InvalidAdvisorFieldError);
    expect(() => AccountDetails.create('BBVA', 'WALLET', '3104567890')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(() => AccountDetails.create('BBVA', 'SAVINGS', '12345678')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(() =>
      AccountDetails.create('NEQUI', 'WALLET', '2104567890'),
    ).toThrow(InvalidAdvisorFieldError);
    expect(() => AccountDetails.create('BBVA', 'LOAN', '123456789')).toThrow(
      InvalidAdvisorFieldError,
    );
  });

  it('validates names, phone and zone', () => {
    expect(() => PersonName.create('A', 'nombres')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(() => PersonName.create('Luz 2', 'nombres')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(PersonName.create("D'Angelo Núñez", 'apellidos').value).toBe(
      "D'Angelo Núñez",
    );
    expect(() => MobilePhone.create('2104567890')).toThrow(
      InvalidAdvisorFieldError,
    );
    expect(() => Zone.create('XXX-99', zones)).toThrow(
      InvalidAdvisorFieldError,
    );
  });
});
