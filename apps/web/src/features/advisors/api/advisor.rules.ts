import type { AccountType, Bank, DocumentType } from './advisor.types';

/*
 * Validation rules of enunciado 4.2, the same ones the API applies. They give immediate
 * feedback in the form; the API stays the authority. Each function returns the code of the
 * broken rule (translated by the form) or null.
 */

export type RuleError =
  | 'documentCc'
  | 'documentCe'
  | 'documentPpt'
  | 'nameLength'
  | 'nameChars'
  | 'birthInvalid'
  | 'birthUnderage'
  | 'phone'
  | 'email'
  | 'accountBank'
  | 'accountNumberBank'
  | 'accountNumberWallet';

const DOCUMENT_RULES: Record<DocumentType, [RegExp, RuleError]> = {
  CC: [/^[1-9]\d{5,9}$/, 'documentCc'],
  CE: [/^\d{6,7}$/, 'documentCe'],
  PPT: [/^\d{7,10}$/, 'documentPpt'],
};

export function validateDocument(
  type: DocumentType,
  number: string,
): RuleError | null {
  const [pattern, error] = DOCUMENT_RULES[type];
  return pattern.test(number) ? null : error;
}

const NAME_CHARS = /^[\p{L}][\p{L}\p{M}' ]*$/u;

export function validateName(value: string): RuleError | null {
  const name = value.trim();
  if (name.length < 2 || name.length > 60) return 'nameLength';
  return NAME_CHARS.test(name) ? null : 'nameChars';
}

/** `today` and `birthDate` are AAAA-MM-DD. The person must be 18 on `today`. */
export function validateBirthDate(
  birthDate: string,
  today: string,
): RuleError | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return 'birthInvalid';
  const [, year, month, day] = match;
  const parsed = new Date(`${birthDate}T00:00:00Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== birthDate
  ) {
    return 'birthInvalid';
  }
  const eighteenthBirthday = `${Number(year) + 18}-${month}-${day}`;
  return eighteenthBirthday <= today ? null : 'birthUnderage';
}

export function validatePhone(value: string): RuleError | null {
  return /^3\d{9}$/.test(value) ? null : 'phone';
}

export function validateEmail(value: string): RuleError | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'email';
}

export const BANKS_BY_ACCOUNT_TYPE: Record<AccountType, readonly Bank[]> = {
  AHORROS: ['BANCOLOMBIA', 'DAVIVIENDA', 'BOGOTA', 'BBVA'],
  CORRIENTE: ['BANCOLOMBIA', 'DAVIVIENDA', 'BOGOTA', 'BBVA'],
  BILLETERA: ['NEQUI', 'DAVIPLATA'],
};

export function validateAccount(
  type: AccountType,
  bank: string,
  number: string,
): { field: 'banco' | 'numero'; error: RuleError } | null {
  if (!(BANKS_BY_ACCOUNT_TYPE[type] as readonly string[]).includes(bank)) {
    return { field: 'banco', error: 'accountBank' };
  }
  if (type === 'BILLETERA') {
    return /^3\d{9}$/.test(number)
      ? null
      : { field: 'numero', error: 'accountNumberWallet' };
  }
  return /^\d{9,16}$/.test(number)
    ? null
    : { field: 'numero', error: 'accountNumberBank' };
}

/** Today as AAAA-MM-DD in the browser's time zone (Colombia, for the leaders). */
export function todayIso(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
