import { randomUUID } from 'node:crypto';
import type { AccountDetails } from '../value-object/account-details.value-object.js';
import { AccountAlreadyReplacedError } from './advisor.errors.js';

export interface CommissionAccountProps {
  id: string;
  details: AccountDetails;
  isCurrent: boolean;
  currentSince: Date;
  replacedAt: Date | null;
}

/**
 * Part of the Advisor aggregate: it is only reached through the advisor, who
 * guarantees that exactly one account is current.
 */
export class CommissionAccount {
  private constructor(private readonly props: CommissionAccountProps) {}

  static create(details: AccountDetails, now = new Date()): CommissionAccount {
    return new CommissionAccount({
      id: randomUUID(),
      details,
      isCurrent: true,
      currentSince: now,
      replacedAt: null,
    });
  }

  /** Rebuilds an account that already exists, for example from persistence. */
  static restore(props: CommissionAccountProps): CommissionAccount {
    return new CommissionAccount({ ...props });
  }

  get id(): string {
    return this.props.id;
  }

  get details(): AccountDetails {
    return this.props.details;
  }

  get isCurrent(): boolean {
    return this.props.isCurrent;
  }

  get currentSince(): Date {
    return this.props.currentSince;
  }

  get replacedAt(): Date | null {
    return this.props.replacedAt;
  }

  /** Keeps the account as history: it is no longer the one used for payments. */
  replace(now = new Date()): void {
    if (!this.props.isCurrent) {
      throw new AccountAlreadyReplacedError(this.id);
    }
    this.props.isCurrent = false;
    this.props.replacedAt = now;
  }
}
