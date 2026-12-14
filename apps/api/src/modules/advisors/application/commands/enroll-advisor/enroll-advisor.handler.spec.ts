import { Advisor } from '../../../domain/advisor/advisor.aggregate-root.js';
import { AdvisorCodeGenerator } from '../../../domain/advisor/advisor-code.generator.js';
import {
  AdvisorAlreadyActiveError,
  DuplicateAdvisorError,
  InvalidAdvisorDataError,
  ReentryNotAllowedYetError,
} from '../../../domain/advisor/advisor.errors.js';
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
import {
  EnrollAdvisorCommand,
  type EnrollAdvisorData,
} from './enroll-advisor.command.js';
import { EnrollAdvisorHandler } from './enroll-advisor.handler.js';

class InMemoryAdvisorRepository extends AdvisorRepository {
  readonly advisors = new Map<string, Advisor>();
  /** Simulates a request that inserted the same person after our lookup. */
  racingAdvisor: Advisor | null = null;

  private key(document: IdDocument) {
    return `${document.type}:${document.number}`;
  }

  async findByDocument(document: IdDocument): Promise<Advisor | null> {
    return this.advisors.get(this.key(document)) ?? null;
  }

  async add(advisor: Advisor): Promise<void> {
    if (this.racingAdvisor) {
      this.advisors.set(
        this.key(this.racingAdvisor.document),
        this.racingAdvisor,
      );
      throw new DuplicateAdvisorError();
    }
    if (this.advisors.has(this.key(advisor.document))) {
      throw new DuplicateAdvisorError();
    }
    this.advisors.set(this.key(advisor.document), advisor);
  }

  async save(advisor: Advisor): Promise<void> {
    this.advisors.set(this.key(advisor.document), advisor);
  }
}

class SequentialCodes extends AdvisorCodeGenerator {
  issued = 0;
  async next(): Promise<AdvisorCode> {
    this.issued += 1;
    return AdvisorCode.fromSequence(121891 + this.issued);
  }
}

class FixedZones extends ZoneCatalog {
  has(zone: string): boolean {
    return ['ANT-03', 'ANT-07', 'VAL-02', 'CUN-11'].includes(zone);
  }
}

class FixedCampaign extends CurrentCampaign {
  get(): Campaign {
    return Campaign.create('2027-01');
  }
}

const zones = new FixedZones();

function withdrawnAdvisor(withdrawalCampaign: string): Advisor {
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
    enrollmentCampaign: Campaign.create('2017-11'),
    withdrawalCampaign: Campaign.create(withdrawalCampaign),
    reentryCampaign: null,
    accounts: [
      CommissionAccount.create(
        AccountDetails.create('BANCOLOMBIA', 'SAVINGS', '24518934410'),
      ),
    ],
    version: 2,
  });
}

const newAdvisorData = (
  overrides: Partial<EnrollAdvisorData> = {},
): EnrollAdvisorData => ({
  documentType: 'CC',
  documentNumber: '1017234471',
  firstNames: 'Marta Lucía',
  lastNames: 'Pérez Gómez',
  zone: 'ANT-07',
  birthDate: '1990-05-20',
  mobilePhone: '3101234567',
  email: 'marta@correo.co',
  account: { bank: 'NEQUI', type: 'WALLET', number: '3101234567' },
  ...overrides,
});

const gloriaData = (
  overrides: Partial<EnrollAdvisorData> = {},
): EnrollAdvisorData => ({
  documentType: 'CC',
  documentNumber: '43512987',
  firstNames: 'Gloria Inés',
  lastNames: 'Arango Mesa',
  zone: 'ANT-03',
  ...overrides,
});

describe('EnrollAdvisorHandler', () => {
  let repository: InMemoryAdvisorRepository;
  let codes: SequentialCodes;
  let handler: EnrollAdvisorHandler;

  const execute = (data: EnrollAdvisorData) =>
    handler.execute(new EnrollAdvisorCommand(data));

  beforeEach(() => {
    repository = new InMemoryAdvisorRepository();
    codes = new SequentialCodes();
    handler = new EnrollAdvisorHandler(
      repository,
      codes,
      zones,
      new FixedCampaign(),
    );
  });

  describe('new advisor', () => {
    it('enrolls her and returns the assigned code', async () => {
      const view = await execute(newAdvisorData());

      expect(view).toEqual({
        code: 'A-121892',
        status: 'ACTIVE',
        reentry: false,
        enrollmentCampaign: '2027-01',
        account: { bank: 'NEQUI', type: 'WALLET', last4: '4567' },
      });
      expect(repository.advisors.size).toBe(1);
    });

    it('accepts a missing email', async () => {
      await execute(newAdvisorData({ email: undefined }));

      const saved = [...repository.advisors.values()][0];
      expect(saved.email).toBeNull();
    });

    it('reports every invalid field at once', async () => {
      const error = await execute(
        newAdvisorData({
          firstNames: 'A',
          mobilePhone: '2101234567',
          zone: 'XXX-99',
          account: { bank: 'NEQUI', type: 'WALLET', number: '123' },
        }),
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(InvalidAdvisorDataError);
      expect(
        (error as InvalidAdvisorDataError).errors.map((e) => e.field).sort(),
      ).toEqual(['celular', 'cuenta.numero', 'nombres', 'zona']);
      expect(repository.advisors.size).toBe(0);
    });

    it('requires birth date, phone and account', async () => {
      const error = await execute(
        newAdvisorData({
          birthDate: undefined,
          mobilePhone: undefined,
          account: undefined,
        }),
      ).catch((e: unknown) => e);

      expect(
        (error as InvalidAdvisorDataError).errors.map((e) => e.field),
      ).toEqual([
        'fechaNacimiento',
        'celular',
        'cuenta.banco',
        'cuenta.tipo',
        'cuenta.numero',
      ]);
    });

    it('does not report an invalid phone also as missing', async () => {
      const error = await execute(newAdvisorData({ mobilePhone: '123' })).catch(
        (e: unknown) => e,
      );

      expect((error as InvalidAdvisorDataError).errors).toHaveLength(1);
    });

    it('rejects a person under 18 without keeping her', async () => {
      const error = await execute(
        newAdvisorData({ birthDate: '2015-01-01' }),
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(InvalidAdvisorDataError);
      expect((error as InvalidAdvisorDataError).errors[0].field).toBe(
        'fechaNacimiento',
      );
      expect(repository.advisors.size).toBe(0);
    });

    it('does not consume a code when the request is invalid', async () => {
      await execute(newAdvisorData({ zone: 'XXX-99' })).catch(() => undefined);

      expect(codes.issued).toBe(0);
    });

    it('rejects a malformed email as a field error, together with the rest', async () => {
      const error = await execute(
        newAdvisorData({ email: 'no-es-correo', zone: 'XXX-99' }),
      ).catch((e: unknown) => e);

      expect(
        (error as InvalidAdvisorDataError).errors.map((e) => e.field).sort(),
      ).toEqual(['correo', 'zona']);
    });

    it('reports an invalid document and stops', async () => {
      await expect(
        execute(newAdvisorData({ documentNumber: '0123456' })),
      ).rejects.toThrow(InvalidAdvisorDataError);
    });

    it('answers "already active" when a concurrent request won the insert', async () => {
      const winner = Advisor.enroll(
        {
          document: IdDocument.create('CC', '1017234471'),
          firstNames: PersonName.create('Marta Lucía', 'nombres'),
          lastNames: PersonName.create('Pérez Gómez', 'apellidos'),
          birthDate: BirthDate.create('1990-05-20'),
          mobilePhone: MobilePhone.create('3101234567'),
          email: null,
          zone: Zone.create('ANT-07', zones),
          account: AccountDetails.create('NEQUI', 'WALLET', '3101234567'),
        },
        AdvisorCode.create('A-121540'),
        Campaign.create('2027-01'),
      );
      repository.racingAdvisor = winner;

      await expect(execute(newAdvisorData())).rejects.toThrow(
        AdvisorAlreadyActiveError,
      );
    });
  });

  describe('returning advisor', () => {
    beforeEach(async () => {
      await repository.save(withdrawnAdvisor('2026-16'));
    });

    it('recovers her code and keeps phone, email and account', async () => {
      const view = await execute(gloriaData());

      expect(view).toMatchObject({
        code: 'A-098112',
        status: 'ACTIVE',
        reentry: true,
        enrollmentCampaign: '2017-11',
        account: { bank: 'BANCOLOMBIA', type: 'SAVINGS', last4: '4410' },
      });
      expect(codes.issued).toBe(0);
      const saved = (await repository.findByDocument(
        IdDocument.create('CC', '43512987'),
      ))!;
      expect(saved.status).toBe('ACTIVE');
      expect(saved.reentryCampaign?.value).toBe('2027-01');
      expect(saved.mobilePhone.value).toBe('3112347781');
    });

    it('applies a new account and keeps the old one as history', async () => {
      await execute(
        gloriaData({
          account: {
            bank: 'DAVIVIENDA',
            type: 'SAVINGS',
            number: '0550488812345',
          },
        }),
      );

      const saved = (await repository.findByDocument(
        IdDocument.create('CC', '43512987'),
      ))!;
      expect(saved.accounts).toHaveLength(2);
      expect(saved.currentAccount().details.bank).toBe('DAVIVIENDA');
    });

    it('ignores a birth date sent by mistake', async () => {
      await execute(gloriaData({ birthDate: 'not-a-date' }));

      const saved = (await repository.findByDocument(
        IdDocument.create('CC', '43512987'),
      ))!;
      expect(saved.birthDate.value).toBe('1971-08-02');
    });

    it('rejects invalid corrections without reentering', async () => {
      await expect(execute(gloriaData({ mobilePhone: '123' }))).rejects.toThrow(
        InvalidAdvisorDataError,
      );

      const saved = (await repository.findByDocument(
        IdDocument.create('CC', '43512987'),
      ))!;
      expect(saved.status).toBe('WITHDRAWN');
    });

    it('rejects a malformed email without reentering', async () => {
      await expect(
        execute(gloriaData({ email: 'no-es-correo' })),
      ).rejects.toThrow(InvalidAdvisorDataError);
    });

    it('applies a new email, trimmed', async () => {
      await execute(gloriaData({ email: ' gloria@correo.co ' }));
      const saved = (await repository.findByDocument(
        IdDocument.create('CC', '43512987'),
      ))!;
      expect(saved.email).toBe('gloria@correo.co');
    });

    it('rejects an advisor who is already active', async () => {
      await execute(gloriaData());

      await expect(execute(gloriaData())).rejects.toThrow(
        AdvisorAlreadyActiveError,
      );
    });
  });

  it('rejects a withdrawn advisor who cannot return yet', async () => {
    await repository.save(withdrawnAdvisor('2026-17'));

    await expect(execute(gloriaData())).rejects.toThrow(
      ReentryNotAllowedYetError,
    );
  });

  it('does not swallow failures that are not field errors', async () => {
    repository.findByDocument = async () => {
      throw new Error('database down');
    };

    await expect(execute(newAdvisorData())).rejects.toThrow('database down');
  });
});
