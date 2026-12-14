import { InvalidAdvisorFieldError } from '../advisor/advisor.errors.js';

export type AccountType = 'SAVINGS' | 'CHECKING' | 'WALLET';

const BANK_ACCOUNT_BANKS = ['BANCOLOMBIA', 'DAVIVIENDA', 'BOGOTA', 'BBVA'];
const WALLET_BANKS = ['NEQUI', 'DAVIPLATA'];

const BANKS_BY_TYPE: Record<AccountType, string[]> = {
  SAVINGS: BANK_ACCOUNT_BANKS,
  CHECKING: BANK_ACCOUNT_BANKS,
  WALLET: WALLET_BANKS,
};

const NUMBER_RULES: Record<AccountType, { pattern: RegExp; message: string }> =
  {
    SAVINGS: {
      pattern: /^\d{9,16}$/,
      message: 'El número de cuenta debe tener de 9 a 16 dígitos',
    },
    CHECKING: {
      pattern: /^\d{9,16}$/,
      message: 'El número de cuenta debe tener de 9 a 16 dígitos',
    },
    WALLET: {
      pattern: /^3\d{9}$/,
      message:
        'El número de la billetera debe tener 10 dígitos y empezar por 3',
    },
  };

/**
 * Where commissions are paid: a bank account or a digital wallet. The valid
 * banks and the number format depend on the type, so the three are validated
 * together. The HTTP layer maps the contract's AHORROS/CORRIENTE/BILLETERA to
 * SAVINGS/CHECKING/WALLET; anything else reaches here and is rejected.
 */
export class AccountDetails {
  private constructor(
    readonly bank: string,
    readonly type: AccountType,
    readonly number: string,
  ) {}

  static create(bank: string, type: string, number: string): AccountDetails {
    if (!(type in BANKS_BY_TYPE)) {
      throw new InvalidAdvisorFieldError(
        'cuenta.tipo',
        'El tipo de cuenta debe ser AHORROS, CORRIENTE o BILLETERA',
      );
    }
    const accountType = type as AccountType;
    const bankName = bank.trim();
    if (!BANKS_BY_TYPE[accountType].includes(bankName)) {
      throw new InvalidAdvisorFieldError(
        'cuenta.banco',
        accountType === 'WALLET'
          ? 'Para una billetera el banco debe ser NEQUI o DAVIPLATA'
          : 'El banco debe ser BANCOLOMBIA, DAVIVIENDA, BOGOTA o BBVA',
      );
    }
    const accountNumber = number.trim();
    const rule = NUMBER_RULES[accountType];
    if (!rule.pattern.test(accountNumber)) {
      throw new InvalidAdvisorFieldError('cuenta.numero', rule.message);
    }
    return new AccountDetails(bankName, accountType, accountNumber);
  }

  /** Only these digits may be shown or logged. */
  get last4(): string {
    return this.number.slice(-4);
  }

  equals(other: AccountDetails): boolean {
    return (
      this.bank === other.bank &&
      this.type === other.type &&
      this.number === other.number
    );
  }
}
