import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Advisor } from '../../../domain/advisor/advisor.aggregate-root.js';
import { DuplicateAdvisorError } from '../../../domain/advisor/advisor.errors.js';
import { AdvisorRepository } from '../../../domain/advisor/advisor.repository.js';
import { CommissionAccount } from '../../../domain/advisor/commission-account.entity.js';
import { AccountDetails } from '../../../domain/value-object/account-details.value-object.js';
import { AdvisorCode } from '../../../domain/value-object/advisor-code.value-object.js';
import { BirthDate } from '../../../domain/value-object/birth-date.value-object.js';
import { Campaign } from '../../../domain/value-object/campaign.value-object.js';
import { IdDocument } from '../../../domain/value-object/id-document.value-object.js';
import { MobilePhone } from '../../../domain/value-object/mobile-phone.value-object.js';
import { PersonName } from '../../../domain/value-object/person-name.value-object.js';
import { Zone } from '../../../domain/value-object/zone.value-object.js';
import { ADVISOR_CODE_SEQUENCE } from '../pg-advisor-code.generator.js';
import { SEED_ADVISORS, type SeedAdvisor } from './advisors.seed.js';

/**
 * Runs when the application starts, after the tables exist:
 * 1. creates the code sequence if it does not exist;
 * 2. loads the initial advisors that are not there yet (safe to repeat);
 * 3. moves the sequence past the highest code, so a new advisor never gets a
 *    code that already exists.
 */
@Injectable()
export class AdvisorsBootstrap implements OnApplicationBootstrap {
  private readonly logger = new Logger(AdvisorsBootstrap.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly advisors: AdvisorRepository,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.dataSource.query(
      `CREATE SEQUENCE IF NOT EXISTS ${ADVISOR_CODE_SEQUENCE}`,
    );
    let loaded = 0;
    for (const seed of SEED_ADVISORS) {
      if (await this.load(seed)) loaded += 1;
    }
    await this.moveSequencePastHighestCode();
    this.logger.log({ loaded }, 'Initial advisors checked');
  }

  private async load(seed: SeedAdvisor): Promise<boolean> {
    const document = IdDocument.create(seed.documentType, seed.documentNumber);
    if (await this.advisors.findByDocument(document)) return false;
    try {
      await this.advisors.add(this.toAdvisor(seed, document));
      return true;
    } catch (error) {
      // Another instance of the API loaded it at the same moment.
      if (error instanceof DuplicateAdvisorError) return false;
      throw error;
    }
  }

  private toAdvisor(seed: SeedAdvisor, document: IdDocument): Advisor {
    return Advisor.restore({
      code: AdvisorCode.create(seed.code),
      document,
      firstNames: PersonName.create(seed.firstNames, 'nombres'),
      lastNames: PersonName.create(seed.lastNames, 'apellidos'),
      birthDate: BirthDate.create(seed.birthDate),
      mobilePhone: MobilePhone.create(seed.mobilePhone),
      email: seed.email,
      zone: Zone.restore(seed.zone),
      status: seed.status,
      enrollmentCampaign: Campaign.create(seed.enrollmentCampaign),
      withdrawalCampaign: seed.withdrawalCampaign
        ? Campaign.create(seed.withdrawalCampaign)
        : null,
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
      version: 0,
    });
  }

  private async moveSequencePastHighestCode(): Promise<void> {
    const [{ highest }] = await this.dataSource.query(
      `SELECT COALESCE(MAX(SUBSTRING(code FROM 3)::int), 0) AS highest FROM advisors`,
    );
    const [{ last_value, is_called }] = await this.dataSource.query(
      `SELECT last_value, is_called FROM ${ADVISOR_CODE_SEQUENCE}`,
    );
    const issued = is_called ? Number(last_value) : 0;
    // Never move it backwards: codes already handed out must not be handed out again.
    if (Number(highest) > issued) {
      await this.dataSource.query(
        `SELECT setval('${ADVISOR_CODE_SEQUENCE}', $1)`,
        [Number(highest)],
      );
    }
  }
}
