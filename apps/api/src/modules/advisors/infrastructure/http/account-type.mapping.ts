import type { AccountType } from '../../domain/value-object/account-details.value-object.js';

/** The contract speaks Spanish; the domain speaks English. */
const CONTRACT_TO_DOMAIN = new Map<string, AccountType>([
  ['AHORROS', 'SAVINGS'],
  ['CORRIENTE', 'CHECKING'],
  ['BILLETERA', 'WALLET'],
]);

const DOMAIN_TO_CONTRACT: Record<AccountType, string> = {
  SAVINGS: 'AHORROS',
  CHECKING: 'CORRIENTE',
  WALLET: 'BILLETERA',
};

/** Unknown values pass through unchanged: the domain rejects them with a 422. */
export function accountTypeFromContract(type: string): string {
  return CONTRACT_TO_DOMAIN.get(type) ?? type;
}

export function accountTypeToContract(type: AccountType): string {
  return DOMAIN_TO_CONTRACT[type];
}
