import { DomainException } from '../../../../shared/exceptions/domain.exception.js';

export class InvalidCampaignError extends DomainException {
  readonly code = 'INVALID_CAMPAIGN';
  readonly kind = 'BAD_REQUEST';

  constructor(message: string) {
    super(message);
  }
}

/**
 * A value that breaks a validation rule of the contract. `field` is the
 * request field it belongs to (`numeroDocumento`, `cuenta.numero`…), so the
 * client can show the message next to it. The message is written for the
 * advisor leader, in Spanish.
 */
export class InvalidAdvisorFieldError extends DomainException {
  readonly code: string = 'INVALID_ADVISOR_FIELD';
  readonly kind = 'BUSINESS_RULE';

  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message, { details: { field } });
  }
}

export class AdvisorUnderageError extends InvalidAdvisorFieldError {
  override readonly code = 'ADVISOR_UNDERAGE';

  constructor() {
    super(
      'fechaNacimiento',
      'La asesora debe ser mayor de 18 años el día de la inscripción',
    );
  }
}

export class AdvisorAlreadyActiveError extends DomainException {
  readonly code = 'ADVISOR_ALREADY_ACTIVE';
  readonly kind = 'CONFLICT';

  constructor(advisorCode: string) {
    super(`Advisor ${advisorCode} is already active`, {
      details: { code: advisorCode },
    });
  }
}

export class ReentryNotAllowedYetError extends DomainException {
  readonly code = 'REENTRY_NOT_ALLOWED_YET';
  readonly kind = 'CONFLICT';

  constructor(advisorCode: string, earliestReentryCampaign: string) {
    super(
      `Advisor ${advisorCode} cannot reenter before campaign ${earliestReentryCampaign}`,
      { details: { code: advisorCode, earliestReentryCampaign } },
    );
  }
}

/** Raised by the repository when the person already has a code (unique document). */
export class DuplicateAdvisorError extends DomainException {
  readonly code = 'DUPLICATE_ADVISOR';
  readonly kind = 'CONFLICT';

  constructor() {
    super('An advisor with this document already exists');
  }
}

/** Raised by the repository when someone else saved the advisor after it was read. */
export class ConcurrentAdvisorUpdateError extends DomainException {
  readonly code = 'CONCURRENT_ADVISOR_UPDATE';
  readonly kind = 'CONFLICT';

  constructor(advisorCode: string) {
    super(`Advisor ${advisorCode} was modified by another request`, {
      details: { code: advisorCode },
    });
  }
}

export class AccountAlreadyReplacedError extends DomainException {
  readonly code = 'ACCOUNT_ALREADY_REPLACED';
  readonly kind = 'BUSINESS_RULE';

  constructor(accountId: string) {
    super(`Commission account ${accountId} was already replaced`, {
      details: { id: accountId },
    });
  }
}

export interface FieldError {
  field: string;
  message: string;
}

/**
 * Every field of a request that broke a rule, reported together so the leader
 * can fix them in one go (the contract answers 422 with one entry per field).
 */
export class InvalidAdvisorDataError extends DomainException {
  readonly code = 'INVALID_ADVISOR_DATA';
  readonly kind = 'BUSINESS_RULE';

  constructor(readonly errors: FieldError[]) {
    super('The advisor data has invalid fields', { details: { errors } });
  }
}
