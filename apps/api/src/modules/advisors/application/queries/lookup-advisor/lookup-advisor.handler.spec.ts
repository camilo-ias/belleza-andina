import { Advisor } from '../../../domain/advisor/advisor.aggregate-root.js';
import { InvalidAdvisorFieldError } from '../../../domain/advisor/advisor.errors.js';
import { AdvisorRepository } from '../../../domain/advisor/advisor.repository.js';
import { CommissionAccount } from '../../../domain/advisor/commission-account.entity.js';
import { CurrentCampaign } from '../../../domain/advisor/current-campaign.js';
import { ZoneCatalog } from '../../../domain/advisor/zone-catalog.js';
import { AccountDetails } from '../../../domain/value-object/account-details.value-object.js';
import { AdvisorCode } from '../../../domain/value-object/advisor-code.value-object.js';
import { BirthDate } from '../../../domain/value-object/birth-date.value-object.js';
import { Campaign } from '../../../domain/value-object/campaign.value-object.js';
import { IdDocument } from '../../../domain/value-object/id-document.value-object.js';
import { MobilePhone } from '../../../domain/value-object/mobile-phone.value-object.js';
import { PersonName } from '../../../domain/value-object/person-name.value-object.js';
import { Zone } from '../../../domain/value-object/zone.value-object.js';
import { LookupAdvisorHandler } from './lookup-advisor.handler.js';
import { LookupAdvisorQuery } from './lookup-advisor.query.js';

class InMemoryAdvisorRepository extends AdvisorRepository {
  readonly advisors: Advisor[] = [];

  async findByDocument(document: IdDocument): Promise<Advisor | null> {
    return this.advisors.find((a) => a.document.equals(document)) ?? null;
  }
  async add(advisor: Advisor): Promise<void> {
    this.advisors.push(advisor);
  }
  async save(): Promise<void> {}
}

class FixedZones extends ZoneCatalog {
  has(): boolean {
    return true;
  }
}

class FixedCampaign extends CurrentCampaign {
  get(): Campaign {
    return Campaign.create('2027-01');
  }
}

const zones = new FixedZones();

function advisor(
  status: 'ACTIVE' | 'WITHDRAWN',
  withdrawalCampaign: string | null,
  documentNumber: string,
  code: string,
): Advisor {
  return Advisor.restore({
    code: AdvisorCode.create(code),
    document: IdDocument.create('CC', documentNumber),
    firstNames: PersonName.create('Gloria Inés', 'nombres'),
    lastNames: PersonName.create('Arango Mesa', 'apellidos'),
    birthDate: BirthDate.create('1971-08-02'),
    mobilePhone: MobilePhone.create('3112347781'),
    email: null,
    zone: Zone.create('ANT-03', zones),
    status,
    enrollmentCampaign: Campaign.create('2017-11'),
    withdrawalCampaign: withdrawalCampaign
      ? Campaign.create(withdrawalCampaign)
      : null,
    reentryCampaign: null,
    accounts: [
      CommissionAccount.create(
        AccountDetails.create('BANCOLOMBIA', 'SAVINGS', '24518934410'),
      ),
    ],
    version: 0,
  });
}

describe('LookupAdvisorHandler', () => {
  let repository: InMemoryAdvisorRepository;
  let handler: LookupAdvisorHandler;

  const lookup = (type: string, number: string) =>
    handler.execute(new LookupAdvisorQuery(type, number));

  beforeEach(() => {
    repository = new InMemoryAdvisorRepository();
    handler = new LookupAdvisorHandler(repository, new FixedCampaign());
  });

  it('says a person is not registered', async () => {
    expect(await lookup('CC', '99999999')).toEqual({
      status: 'NOT_REGISTERED',
    });
  });

  it('gives only the code and first names of an active advisor', async () => {
    repository.advisors.push(advisor('ACTIVE', null, '43512987', 'A-104233'));

    expect(await lookup('CC', '43512987')).toEqual({
      status: 'ACTIVE',
      code: 'A-104233',
      firstNames: 'Gloria Inés',
    });
  });

  it('prefills a withdrawn advisor who can return, with masked data', async () => {
    repository.advisors.push(
      advisor('WITHDRAWN', '2026-16', '43512987', 'A-098112'),
    );

    expect(await lookup('CC', '43512987')).toEqual({
      status: 'WITHDRAWN',
      code: 'A-098112',
      firstNames: 'Gloria Inés',
      lastNames: 'Arango Mesa',
      zone: 'ANT-03',
      mobilePhoneLast4: '7781',
      email: null,
      account: { bank: 'BANCOLOMBIA', type: 'SAVINGS', last4: '4410' },
      withdrawalCampaign: '2026-16',
      canReenter: true,
      earliestReentryCampaign: '2027-01',
    });
  });

  it('tells a withdrawn advisor who cannot return yet when she can', async () => {
    repository.advisors.push(
      advisor('WITHDRAWN', '2026-17', '43512987', 'A-110457'),
    );

    expect(await lookup('CC', '43512987')).toMatchObject({
      status: 'WITHDRAWN',
      canReenter: false,
      earliestReentryCampaign: '2027-02',
    });
  });

  it('does not expose the full document or account number', async () => {
    repository.advisors.push(
      advisor('WITHDRAWN', '2026-16', '43512987', 'A-098112'),
    );

    const json = JSON.stringify(await lookup('CC', '43512987'));

    expect(json).not.toContain('43512987');
    expect(json).not.toContain('24518934410');
    expect(json).not.toContain('3112347781');
  });

  it('rejects an invalid document', async () => {
    await expect(lookup('CC', '0123')).rejects.toThrow(
      InvalidAdvisorFieldError,
    );
  });
});
