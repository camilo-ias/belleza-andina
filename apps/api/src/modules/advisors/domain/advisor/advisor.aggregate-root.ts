import type { AccountDetails } from '../value-object/account-details.value-object.js';
import type { AdvisorCode } from '../value-object/advisor-code.value-object.js';
import type { BirthDate } from '../value-object/birth-date.value-object.js';
import type { Campaign } from '../value-object/campaign.value-object.js';
import type { IdDocument } from '../value-object/id-document.value-object.js';
import type { MobilePhone } from '../value-object/mobile-phone.value-object.js';
import type { PersonName } from '../value-object/person-name.value-object.js';
import type { Zone } from '../value-object/zone.value-object.js';
import {
  AdvisorAlreadyActiveError,
  AdvisorUnderageError,
  ReentryNotAllowedYetError,
} from './advisor.errors.js';
import { CommissionAccount } from './commission-account.entity.js';

export type AdvisorStatus = 'ACTIVE' | 'WITHDRAWN';

/** A withdrawn advisor can come back from the third campaign after her withdrawal. */
export const REENTRY_WAIT_CAMPAIGNS = 3;

export interface AdvisorProps {
  code: AdvisorCode;
  document: IdDocument;
  firstNames: PersonName;
  lastNames: PersonName;
  birthDate: BirthDate;
  mobilePhone: MobilePhone;
  email: string | null;
  zone: Zone;
  status: AdvisorStatus;
  enrollmentCampaign: Campaign;
  withdrawalCampaign: Campaign | null;
  reentryCampaign: Campaign | null;
  accounts: CommissionAccount[];
  /**
   * Optimistic locking. The domain never changes it: it only carries the
   * version that was read, so the repository can refuse to overwrite an
   * advisor that someone else modified in the meantime.
   */
  version: number;
}

/** Everything a new advisor must provide (the email is the only optional field). */
export interface EnrollmentData {
  document: IdDocument;
  firstNames: PersonName;
  lastNames: PersonName;
  birthDate: BirthDate;
  mobilePhone: MobilePhone;
  email: string | null;
  zone: Zone;
  account: AccountDetails;
}

/**
 * What a returning advisor may correct. Names and zone are always sent;
 * the phone, email and account are kept when omitted.
 */
export interface ReentryChanges {
  firstNames: PersonName;
  lastNames: PersonName;
  zone: Zone;
  mobilePhone?: MobilePhone;
  email?: string | null;
  account?: AccountDetails;
}

export interface ReentryEvaluation {
  allowed: boolean;
  /** First campaign in which she can return. `null` when she is not withdrawn. */
  earliestCampaign: Campaign | null;
}

/**
 * Plain TypeScript, no Nest or TypeORM imports.
 *
 * The advisor code is the identity and never changes: a person keeps the same
 * code for her whole relationship with the company. The code is assigned
 * outside the aggregate (see AdvisorCodeGenerator) and passed to `enroll`.
 *
 * Invariant: exactly one commission account is current.
 */
export class Advisor {
  private constructor(private readonly props: AdvisorProps) {}

  static enroll(
    data: EnrollmentData,
    code: AdvisorCode,
    currentCampaign: Campaign,
    now = new Date(),
  ): Advisor {
    if (!data.birthDate.isAdult(now)) {
      throw new AdvisorUnderageError();
    }
    return new Advisor({
      code,
      document: data.document,
      firstNames: data.firstNames,
      lastNames: data.lastNames,
      birthDate: data.birthDate,
      mobilePhone: data.mobilePhone,
      email: data.email,
      zone: data.zone,
      status: 'ACTIVE',
      enrollmentCampaign: currentCampaign,
      withdrawalCampaign: null,
      reentryCampaign: null,
      accounts: [CommissionAccount.create(data.account, now)],
      version: 0,
    });
  }

  /** Rebuilds an advisor that already exists, for example from persistence. */
  static restore(props: AdvisorProps): Advisor {
    const current = props.accounts.filter((account) => account.isCurrent);
    if (current.length !== 1) {
      throw new Error(
        `Advisor ${props.code.value} must have exactly one current account, found ${current.length}`,
      );
    }
    return new Advisor({ ...props, accounts: [...props.accounts] });
  }

  get code(): AdvisorCode {
    return this.props.code;
  }

  get document(): IdDocument {
    return this.props.document;
  }

  get firstNames(): PersonName {
    return this.props.firstNames;
  }

  get lastNames(): PersonName {
    return this.props.lastNames;
  }

  get birthDate(): BirthDate {
    return this.props.birthDate;
  }

  get mobilePhone(): MobilePhone {
    return this.props.mobilePhone;
  }

  get email(): string | null {
    return this.props.email;
  }

  get zone(): Zone {
    return this.props.zone;
  }

  get status(): AdvisorStatus {
    return this.props.status;
  }

  get enrollmentCampaign(): Campaign {
    return this.props.enrollmentCampaign;
  }

  get withdrawalCampaign(): Campaign | null {
    return this.props.withdrawalCampaign;
  }

  get reentryCampaign(): Campaign | null {
    return this.props.reentryCampaign;
  }

  get version(): number {
    return this.props.version;
  }

  /** All accounts she has had, the current one included. */
  get accounts(): readonly CommissionAccount[] {
    return this.props.accounts;
  }

  currentAccount(): CommissionAccount {
    // `restore` and `enroll` guarantee there is exactly one.
    return this.props.accounts.find((account) => account.isCurrent)!;
  }

  /** Whether she can return in `currentCampaign`, and from which campaign. */
  evaluateReentry(currentCampaign: Campaign): ReentryEvaluation {
    if (this.props.status !== 'WITHDRAWN' || !this.props.withdrawalCampaign) {
      return { allowed: false, earliestCampaign: null };
    }
    const earliestCampaign = this.props.withdrawalCampaign.plus(
      REENTRY_WAIT_CAMPAIGNS,
    );
    return {
      allowed: currentCampaign.compareTo(earliestCampaign) >= 0,
      earliestCampaign,
    };
  }

  /**
   * She recovers her code and history and becomes ACTIVE. Her document and
   * birth date never change; the phone, email and account are kept unless
   * new ones are provided.
   */
  reenter(
    changes: ReentryChanges,
    currentCampaign: Campaign,
    now = new Date(),
  ): void {
    if (this.props.status === 'ACTIVE') {
      throw new AdvisorAlreadyActiveError(this.code.value);
    }
    const { allowed, earliestCampaign } = this.evaluateReentry(currentCampaign);
    if (!allowed) {
      throw new ReentryNotAllowedYetError(
        this.code.value,
        earliestCampaign!.value,
      );
    }

    this.props.firstNames = changes.firstNames;
    this.props.lastNames = changes.lastNames;
    this.props.zone = changes.zone;
    if (changes.mobilePhone) this.props.mobilePhone = changes.mobilePhone;
    if (changes.email !== undefined) this.props.email = changes.email;
    if (changes.account) this.replaceCurrentAccount(changes.account, now);

    this.props.status = 'ACTIVE';
    this.props.reentryCampaign = currentCampaign;
  }

  /** Keeps the old account as history and makes the new one the only current. */
  private replaceCurrentAccount(details: AccountDetails, now: Date): void {
    this.currentAccount().replace(now);
    this.props.accounts.push(CommissionAccount.create(details, now));
  }
}
