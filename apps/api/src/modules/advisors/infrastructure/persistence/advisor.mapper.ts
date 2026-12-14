import { Injectable } from '@nestjs/common';
import {
  Advisor,
  type AdvisorStatus,
} from '../../domain/advisor/advisor.aggregate-root.js';
import { CommissionAccount } from '../../domain/advisor/commission-account.entity.js';
import { AccountDetails } from '../../domain/value-object/account-details.value-object.js';
import { AdvisorCode } from '../../domain/value-object/advisor-code.value-object.js';
import { BirthDate } from '../../domain/value-object/birth-date.value-object.js';
import { Campaign } from '../../domain/value-object/campaign.value-object.js';
import { IdDocument } from '../../domain/value-object/id-document.value-object.js';
import { MobilePhone } from '../../domain/value-object/mobile-phone.value-object.js';
import { PersonName } from '../../domain/value-object/person-name.value-object.js';
import { Zone } from '../../domain/value-object/zone.value-object.js';
import { SensitiveDataProtector } from '../security/sensitive-data-protector.js';
import { AdvisorOrmEntity } from './advisor.orm-entity.js';
import { CommissionAccountOrmEntity } from './commission-account.orm-entity.js';

/**
 * Not static like TaskMapper: it needs the protector to hash and encrypt on
 * the way in, and to decrypt on the way out.
 */
@Injectable()
export class AdvisorMapper {
  constructor(private readonly protector: SensitiveDataProtector) {}

  /** `now` fills the audit columns of a new row. */
  toOrmEntity(advisor: Advisor, now = new Date()): AdvisorOrmEntity {
    const entity = new AdvisorOrmEntity();
    entity.code = advisor.code.value;
    entity.documentType = advisor.document.type;
    entity.documentHash = this.protector.hashDocument(advisor.document.number);
    entity.documentEncrypted = this.protector.encrypt(advisor.document.number);
    entity.firstNames = advisor.firstNames.value;
    entity.lastNames = advisor.lastNames.value;
    entity.birthDate = advisor.birthDate.value;
    entity.mobilePhone = advisor.mobilePhone.value;
    entity.email = advisor.email;
    entity.zone = advisor.zone.value;
    entity.status = advisor.status;
    entity.enrollmentCampaign = advisor.enrollmentCampaign.value;
    entity.withdrawalCampaign = advisor.withdrawalCampaign?.value ?? null;
    entity.reentryCampaign = advisor.reentryCampaign?.value ?? null;
    entity.version = advisor.version;
    entity.createdAt = now;
    entity.updatedAt = now;
    entity.accounts = advisor.accounts.map((account) =>
      this.accountToOrmEntity(account, advisor.code.value),
    );
    return entity;
  }

  toDomain(entity: AdvisorOrmEntity): Advisor {
    return Advisor.restore({
      code: AdvisorCode.create(entity.code),
      document: IdDocument.create(
        entity.documentType,
        this.protector.decrypt(entity.documentEncrypted),
      ),
      firstNames: PersonName.create(entity.firstNames, 'nombres'),
      lastNames: PersonName.create(entity.lastNames, 'apellidos'),
      birthDate: BirthDate.create(entity.birthDate),
      mobilePhone: MobilePhone.create(entity.mobilePhone),
      email: entity.email,
      zone: Zone.restore(entity.zone),
      status: entity.status as AdvisorStatus,
      enrollmentCampaign: Campaign.create(entity.enrollmentCampaign),
      withdrawalCampaign: entity.withdrawalCampaign
        ? Campaign.create(entity.withdrawalCampaign)
        : null,
      reentryCampaign: entity.reentryCampaign
        ? Campaign.create(entity.reentryCampaign)
        : null,
      accounts: entity.accounts.map((account) => this.accountToDomain(account)),
      version: entity.version,
    });
  }

  accountToOrmEntity(
    account: CommissionAccount,
    advisorCode: string,
  ): CommissionAccountOrmEntity {
    const entity = new CommissionAccountOrmEntity();
    entity.id = account.id;
    entity.advisorCode = advisorCode;
    entity.bank = account.details.bank;
    entity.type = account.details.type;
    entity.accountNumberEncrypted = this.protector.encrypt(
      account.details.number,
    );
    entity.isCurrent = account.isCurrent;
    entity.currentSince = account.currentSince;
    entity.replacedAt = account.replacedAt;
    return entity;
  }

  private accountToDomain(
    entity: CommissionAccountOrmEntity,
  ): CommissionAccount {
    return CommissionAccount.restore({
      id: entity.id,
      details: AccountDetails.create(
        entity.bank,
        entity.type,
        this.protector.decrypt(entity.accountNumberEncrypted),
      ),
      isCurrent: entity.isCurrent,
      currentSince: entity.currentSince,
      replacedAt: entity.replacedAt,
    });
  }
}
