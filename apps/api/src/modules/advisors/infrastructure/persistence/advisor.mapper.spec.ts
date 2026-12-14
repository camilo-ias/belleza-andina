import { randomBytes } from 'node:crypto';
import { Advisor } from '../../domain/advisor/advisor.aggregate-root.js';
import { SensitiveDataProtector } from '../security/sensitive-data-protector.js';
import { SEED_ADVISORS } from './seed/advisors.seed.js';
import { AdvisorMapper } from './advisor.mapper.js';
import { CommissionAccount } from '../../domain/advisor/commission-account.entity.js';
import { AccountDetails } from '../../domain/value-object/account-details.value-object.js';
import { AdvisorCode } from '../../domain/value-object/advisor-code.value-object.js';
import { BirthDate } from '../../domain/value-object/birth-date.value-object.js';
import { Campaign } from '../../domain/value-object/campaign.value-object.js';
import { IdDocument } from '../../domain/value-object/id-document.value-object.js';
import { MobilePhone } from '../../domain/value-object/mobile-phone.value-object.js';
import { PersonName } from '../../domain/value-object/person-name.value-object.js';
import { Zone } from '../../domain/value-object/zone.value-object.js';

const mapper = new AdvisorMapper(
  new SensitiveDataProtector(randomBytes(32), 'a-long-enough-pepper-value'),
);

function gloria(): Advisor {
  const seed = SEED_ADVISORS[1];
  return Advisor.restore({
    code: AdvisorCode.create(seed.code),
    document: IdDocument.create(seed.documentType, seed.documentNumber),
    firstNames: PersonName.create(seed.firstNames, 'nombres'),
    lastNames: PersonName.create(seed.lastNames, 'apellidos'),
    birthDate: BirthDate.create(seed.birthDate),
    mobilePhone: MobilePhone.create(seed.mobilePhone),
    email: seed.email,
    zone: Zone.restore(seed.zone),
    status: 'WITHDRAWN',
    enrollmentCampaign: Campaign.create(seed.enrollmentCampaign),
    withdrawalCampaign: Campaign.create('2026-16'),
    reentryCampaign: null,
    accounts: [
      CommissionAccount.create(
        AccountDetails.create(
          seed.account.bank,
          seed.account.type,
          seed.account.number,
        ),
      ),
    ],
    version: 3,
  });
}

describe('AdvisorMapper', () => {
  it('survives a round trip to the stored form and back', () => {
    const original = gloria();

    const restored = mapper.toDomain(mapper.toOrmEntity(original));

    expect(restored.code.value).toBe('A-098112');
    expect(restored.document.equals(original.document)).toBe(true);
    expect(restored.firstNames.value).toBe('Gloria Inés');
    expect(restored.status).toBe('WITHDRAWN');
    expect(restored.withdrawalCampaign?.value).toBe('2026-16');
    expect(restored.zone.value).toBe('ANT-03');
    expect(restored.version).toBe(3);
    expect(restored.currentAccount().details.number).toBe('24518934410');
    expect(restored.currentAccount().details.type).toBe('SAVINGS');
  });

  it('never stores the document or the account number in the clear', () => {
    const entity = mapper.toOrmEntity(gloria());

    const stored = JSON.stringify({
      ...entity,
      documentEncrypted: entity.documentEncrypted.toString('hex'),
      accounts: entity.accounts.map((a) => ({
        ...a,
        accountNumberEncrypted: a.accountNumberEncrypted.toString('hex'),
      })),
    });

    expect(stored).not.toContain('43512987');
    expect(stored).not.toContain('24518934410');
    expect(entity.documentHash).toMatch(/^[0-9a-f]{64}$/);
  });
});
