import type { EnrollmentView } from '../../../../application/views/enrollment.view.js';
import { accountTypeToContract } from '../../account-type.mapping.js';

/** The contract's 201 answer to POST /api/asesoras. */
export interface EnrollmentResponse {
  codigo: string;
  estado: 'ACTIVA';
  reingreso: boolean;
  campanaIngreso: string;
  cuenta: { banco: string; tipo: string; terminacion: string };
}

export function toEnrollmentResponse(view: EnrollmentView): EnrollmentResponse {
  return {
    codigo: view.code,
    estado: 'ACTIVA',
    reingreso: view.reentry,
    campanaIngreso: view.enrollmentCampaign,
    cuenta: {
      banco: view.account.bank,
      tipo: accountTypeToContract(view.account.type),
      terminacion: view.account.last4,
    },
  };
}
