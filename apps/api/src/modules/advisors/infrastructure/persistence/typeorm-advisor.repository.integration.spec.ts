import { randomBytes, randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Advisor } from '../../domain/advisor/advisor.aggregate-root.js';
import {
  ConcurrentAdvisorUpdateError,
  DuplicateAdvisorError,
} from '../../domain/advisor/advisor.errors.js';
import { AccountDetails } from '../../domain/value-object/account-details.value-object.js';
import { AdvisorCode } from '../../domain/value-object/advisor-code.value-object.js';
import { BirthDate } from '../../domain/value-object/birth-date.value-object.js';
import { Campaign } from '../../domain/value-object/campaign.value-object.js';
import { IdDocument } from '../../domain/value-object/id-document.value-object.js';
import { MobilePhone } from '../../domain/value-object/mobile-phone.value-object.js';
import { PersonName } from '../../domain/value-object/person-name.value-object.js';
import { Zone } from '../../domain/value-object/zone.value-object.js';
import { SensitiveDataProtector } from '../security/sensitive-data-protector.js';
import { AdvisorMapper } from './advisor.mapper.js';
import { AdvisorOrmEntity } from './advisor.orm-entity.js';
import { CommissionAccountOrmEntity } from './commission-account.orm-entity.js';
import { PgAdvisorCodeGenerator } from './pg-advisor-code.generator.js';
import { TypeOrmAdvisorRepository } from './typeorm-advisor.repository.js';

/**
 * Needs a real PostgreSQL, so it only runs when INTEGRATION_DB=1 and the DB_*
 * variables are set (for example inside the api container). It creates its own
 * temporary database and drops it afterwards.
 */
describe.runIf(process.env.INTEGRATION_DB === '1')(
  'TypeOrmAdvisorRepository (PostgreSQL)',
  () => {
    const databaseName = `advisors_it_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
    const connection = (database: string) => ({
      type: 'postgres' as const,
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT ?? 5432),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database,
    });
    let admin: DataSource;
    let dataSource: DataSource;
    let repository: TypeOrmAdvisorRepository;
    let codes: PgAdvisorCodeGenerator;
    let sequence = 1000;

    beforeAll(async () => {
      admin = await new DataSource(connection('postgres')).initialize();
      await admin.query(`CREATE DATABASE ${databaseName}`);
      dataSource = await new DataSource({
        ...connection(databaseName),
        entities: [AdvisorOrmEntity, CommissionAccountOrmEntity],
        synchronize: true,
      }).initialize();
      await dataSource.query('CREATE SEQUENCE advisor_code_seq');

      const protector = new SensitiveDataProtector(
        randomBytes(32),
        'a-long-enough-pepper-value',
      );
      repository = new TypeOrmAdvisorRepository(
        dataSource.getRepository(AdvisorOrmEntity),
        dataSource,
        new AdvisorMapper(protector),
        protector,
      );
      codes = new PgAdvisorCodeGenerator(dataSource);
    });

    afterAll(async () => {
      await dataSource?.destroy();
      await admin?.query(`DROP DATABASE IF EXISTS ${databaseName}`);
      await admin?.destroy();
    });

    const newAdvisor = (documentNumber: string, code: string) =>
      Advisor.enroll(
        {
          document: IdDocument.create('CC', documentNumber),
          firstNames: PersonName.create('Marta Lucía', 'nombres'),
          lastNames: PersonName.create('Pérez Gómez', 'apellidos'),
          birthDate: BirthDate.create('1990-05-20'),
          mobilePhone: MobilePhone.create('3101234567'),
          email: 'marta@correo.co',
          zone: Zone.restore('ANT-07'),
          account: AccountDetails.create('NEQUI', 'WALLET', '3101234567'),
        },
        AdvisorCode.create(code),
        Campaign.create('2027-01'),
      );

    const withdrawn = async (documentNumber: string) => {
      const code = `A-${String(sequence++).padStart(6, '0')}`;
      const advisor = newAdvisor(documentNumber, code);
      await repository.add(advisor);
      // Mark her as withdrawn directly: retiring is not part of this cut.
      await dataSource.query(
        `UPDATE advisors SET status = 'WITHDRAWN', withdrawal_campaign = '2026-16' WHERE code = $1`,
        [code],
      );
      return (await repository.findByDocument(advisor.document))!;
    };

    it('stores an advisor and reads it back', async () => {
      const advisor = newAdvisor('1111111111', 'A-000901');
      await repository.add(advisor);

      const found = await repository.findByDocument(advisor.document);

      expect(found?.code.value).toBe('A-000901');
      expect(found?.document.number).toBe('1111111111');
      expect(found?.currentAccount().details.number).toBe('3101234567');
      expect(found?.version).toBe(0);
    });

    it('does not keep the document or the account number in the clear', async () => {
      const rows = await dataSource.query(
        `SELECT a::text AS advisor FROM advisors a WHERE code = 'A-000901'`,
      );
      const accounts = await dataSource.query(
        `SELECT c::text AS account FROM commission_accounts c WHERE advisor_code = 'A-000901'`,
      );

      expect(rows[0].advisor).not.toContain('1111111111');
      expect(accounts[0].account).not.toContain('3101234567');
    });

    it('returns null for a person that is not registered', async () => {
      expect(
        await repository.findByDocument(IdDocument.create('CC', '9999999999')),
      ).toBeNull();
    });

    it('lets exactly one of many simultaneous inserts of the same person win', async () => {
      const attempts = Array.from({ length: 10 }, (_, i) =>
        repository.add(
          newAdvisor('2222222222', `A-0020${String(i).padStart(2, '0')}`),
        ),
      );

      const results = await Promise.allSettled(attempts);

      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      for (const result of results.filter((r) => r.status === 'rejected')) {
        expect(result.reason).toBeInstanceOf(DuplicateAdvisorError);
      }
      const [{ count }] = await dataSource.query(
        `SELECT count(*)::int AS count FROM advisors WHERE document_type = 'CC' AND document_hash = (SELECT document_hash FROM advisors WHERE code LIKE 'A-0020%' LIMIT 1)`,
      );
      expect(count).toBe(1);
    });

    it('never hands out the same code twice', async () => {
      const issued = await Promise.all(
        Array.from({ length: 30 }, () => codes.next()),
      );

      expect(new Set(issued.map((c) => c.value)).size).toBe(30);
    });

    it('saves a reentry with a new account and keeps the old one as history', async () => {
      const advisor = await withdrawn('3333333333');

      advisor.reenter(
        {
          firstNames: advisor.firstNames,
          lastNames: advisor.lastNames,
          zone: advisor.zone,
          account: AccountDetails.create('BBVA', 'SAVINGS', '123456789012'),
        },
        Campaign.create('2027-01'),
      );
      await repository.save(advisor);

      const saved = (await repository.findByDocument(advisor.document))!;
      expect(saved.status).toBe('ACTIVE');
      expect(saved.reentryCampaign?.value).toBe('2027-01');
      expect(saved.version).toBe(1);
      expect(saved.accounts).toHaveLength(2);
      expect(saved.accounts.filter((a) => a.isCurrent)).toHaveLength(1);
      expect(saved.currentAccount().details.bank).toBe('BBVA');
    });

    it('refuses to overwrite an advisor that someone else saved first', async () => {
      const first = await withdrawn('4444444444');
      const second = (await repository.findByDocument(first.document))!;
      const changes = (advisor: Advisor) => ({
        firstNames: advisor.firstNames,
        lastNames: advisor.lastNames,
        zone: advisor.zone,
      });
      first.reenter(changes(first), Campaign.create('2027-01'));
      second.reenter(changes(second), Campaign.create('2027-01'));

      await repository.save(first);

      await expect(repository.save(second)).rejects.toThrow(
        ConcurrentAdvisorUpdateError,
      );
    });

    it('rolls back everything when the update is refused', async () => {
      const first = await withdrawn('5555555555');
      const second = (await repository.findByDocument(first.document))!;
      const changes = (advisor: Advisor) => ({
        firstNames: advisor.firstNames,
        lastNames: advisor.lastNames,
        zone: advisor.zone,
      });
      first.reenter(changes(first), Campaign.create('2027-01'));
      await repository.save(first);
      second.reenter(
        {
          ...changes(second),
          account: AccountDetails.create('BBVA', 'SAVINGS', '123456789012'),
        },
        Campaign.create('2027-01'),
      );

      await expect(repository.save(second)).rejects.toThrow(
        ConcurrentAdvisorUpdateError,
      );

      const saved = (await repository.findByDocument(first.document))!;
      expect(saved.accounts).toHaveLength(1);
    });
  },
);
