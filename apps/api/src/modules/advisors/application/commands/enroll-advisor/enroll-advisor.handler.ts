import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { Traced } from '../../../../../shared/observability/traced.decorator.js';
import { Advisor } from '../../../domain/advisor/advisor.aggregate-root.js';
import { AdvisorCodeGenerator } from '../../../domain/advisor/advisor-code.generator.js';
import {
  AdvisorAlreadyActiveError,
  DuplicateAdvisorError,
} from '../../../domain/advisor/advisor.errors.js';
import { AdvisorRepository } from '../../../domain/advisor/advisor.repository.js';
import { CurrentCampaign } from '../../../domain/advisor/current-campaign.js';
import { ZoneCatalog } from '../../../domain/advisor/zone-catalog.js';
import { AccountDetails } from '../../../domain/value-object/account-details.value-object.js';
import { BirthDate } from '../../../domain/value-object/birth-date.value-object.js';
import type { Campaign } from '../../../domain/value-object/campaign.value-object.js';
import { validateEmail } from '../../../domain/value-object/email.validation.js';
import { IdDocument } from '../../../domain/value-object/id-document.value-object.js';
import { MobilePhone } from '../../../domain/value-object/mobile-phone.value-object.js';
import { PersonName } from '../../../domain/value-object/person-name.value-object.js';
import { Zone } from '../../../domain/value-object/zone.value-object.js';
import {
  toEnrollmentView,
  type EnrollmentView,
} from '../../views/enrollment.view.js';
import {
  EnrollAdvisorCommand,
  type EnrollAdvisorData,
} from './enroll-advisor.command.js';
import { FieldErrors } from './field-errors.js';

/** The fields both a new and a returning advisor send, already validated. */
interface CommonFields {
  document: IdDocument;
  firstNames: PersonName;
  lastNames: PersonName;
  zone: Zone;
  mobilePhone?: MobilePhone;
  /** `undefined` keeps the registered one, `null` clears it. */
  email?: string | null;
  account?: AccountDetails;
}

@CommandHandler(EnrollAdvisorCommand)
export class EnrollAdvisorHandler implements ICommandHandler<EnrollAdvisorCommand> {
  constructor(
    private readonly advisors: AdvisorRepository,
    private readonly codes: AdvisorCodeGenerator,
    private readonly zones: ZoneCatalog,
    private readonly currentCampaign: CurrentCampaign,
  ) {}

  @Traced()
  async execute({ data }: EnrollAdvisorCommand): Promise<EnrollmentView> {
    const now = new Date();
    const campaign = this.currentCampaign.get();
    const errors = new FieldErrors();

    const common = this.parseCommonFields(data, errors);
    // Without a valid document we cannot tell a new advisor from a returning one.
    if (!common.document) errors.throwIfAny();

    const existing = await this.advisors.findByDocument(common.document!);
    return existing
      ? this.reenter(existing, data, common, campaign, now, errors)
      : this.enrollNew(data, common, campaign, now, errors);
  }

  private parseCommonFields(
    data: EnrollAdvisorData,
    errors: FieldErrors,
  ): Partial<CommonFields> {
    return {
      document: errors.collect(() =>
        IdDocument.create(data.documentType, data.documentNumber),
      ),
      firstNames: errors.collect(() =>
        PersonName.create(data.firstNames, 'nombres'),
      ),
      lastNames: errors.collect(() =>
        PersonName.create(data.lastNames, 'apellidos'),
      ),
      zone: errors.collect(() => Zone.create(data.zone, this.zones)),
      mobilePhone:
        data.mobilePhone === undefined
          ? undefined
          : errors.collect(() => MobilePhone.create(data.mobilePhone!)),
      email:
        typeof data.email === 'string'
          ? errors.collect(() => validateEmail(data.email as string))
          : data.email,
      account: data.account
        ? errors.collect(() =>
            AccountDetails.create(
              data.account!.bank,
              data.account!.type,
              data.account!.number,
            ),
          )
        : undefined,
    };
  }

  private async enrollNew(
    data: EnrollAdvisorData,
    common: Partial<CommonFields>,
    campaign: Campaign,
    now: Date,
    errors: FieldErrors,
  ): Promise<EnrollmentView> {
    // Presence is checked on the raw values, so an invalid phone is reported
    // once (as invalid), not also as missing.
    errors.require(data.birthDate, 'fechaNacimiento');
    errors.require(data.mobilePhone, 'celular');
    const birthDate =
      data.birthDate === undefined
        ? undefined
        : errors.collect(() => BirthDate.create(data.birthDate!));
    if (data.account === undefined) {
      for (const field of ['banco', 'tipo', 'numero']) {
        errors.add(`cuenta.${field}`, 'Este campo es obligatorio');
      }
    }
    errors.throwIfAny();

    // Only now: a request that fails validation must not consume a code.
    const code = await this.codes.next();
    const advisor = errors.collect(() =>
      Advisor.enroll(
        {
          document: common.document!,
          firstNames: common.firstNames!,
          lastNames: common.lastNames!,
          birthDate: birthDate!,
          mobilePhone: common.mobilePhone!,
          email: common.email ?? null,
          zone: common.zone!,
          account: common.account!,
        },
        code,
        campaign,
        now,
      ),
    );
    errors.throwIfAny();

    try {
      await this.advisors.add(advisor!);
    } catch (error) {
      throw await this.explainDuplicate(error, common.document!);
    }
    return toEnrollmentView(advisor!, false);
  }

  private async reenter(
    advisor: Advisor,
    data: EnrollAdvisorData,
    common: Partial<CommonFields>,
    campaign: Campaign,
    now: Date,
    errors: FieldErrors,
  ): Promise<EnrollmentView> {
    errors.throwIfAny();

    advisor.reenter(
      {
        firstNames: common.firstNames!,
        lastNames: common.lastNames!,
        zone: common.zone!,
        mobilePhone: common.mobilePhone,
        email: common.email,
        account: common.account,
      },
      campaign,
      now,
    );
    await this.advisors.save(advisor);
    return toEnrollmentView(advisor, true);
  }

  /**
   * Another request created the same person between our lookup and our insert
   * (the unique document constraint caught it). She is now active, which is
   * what the leader needs to hear.
   */
  private async explainDuplicate(
    error: unknown,
    document: IdDocument,
  ): Promise<unknown> {
    if (!(error instanceof DuplicateAdvisorError)) return error;
    const winner = await this.advisors.findByDocument(document);
    return winner?.status === 'ACTIVE'
      ? new AdvisorAlreadyActiveError(winner.code.value)
      : error;
  }
}
