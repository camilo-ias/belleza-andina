import type {
  AdvisorLookupView,
  WithdrawnAdvisorView,
} from '../../../../application/views/advisor-lookup.view.js';
import { accountTypeToContract } from '../../account-type.mapping.js';

/** The contract's answer to POST /api/asesoras/consultas. */
export type AdvisorLookupResponse =
  | { estado: 'NO_REGISTRADA' }
  | { estado: 'ACTIVA'; codigo: string; nombres: string }
  | {
      estado: 'RETIRADA';
      codigo: string;
      nombres: string;
      apellidos: string;
      zona: string;
      celularTerminacion: string;
      correo: string | null;
      cuenta: { banco: string; tipo: string; terminacion: string };
      campanaRetiro: string;
      puedeReingresar: boolean;
      campanaPosibleReingreso: string;
    };

export function toAdvisorLookupResponse(
  view: AdvisorLookupView,
): AdvisorLookupResponse {
  switch (view.status) {
    case 'NOT_REGISTERED':
      return { estado: 'NO_REGISTRADA' };
    case 'ACTIVE':
      return { estado: 'ACTIVA', codigo: view.code, nombres: view.firstNames };
    case 'WITHDRAWN':
      return toWithdrawnResponse(view);
  }
}

function toWithdrawnResponse(
  view: WithdrawnAdvisorView,
): AdvisorLookupResponse {
  return {
    estado: 'RETIRADA',
    codigo: view.code,
    nombres: view.firstNames,
    apellidos: view.lastNames,
    zona: view.zone,
    celularTerminacion: view.mobilePhoneLast4,
    correo: view.email,
    cuenta: {
      banco: view.account.bank,
      tipo: accountTypeToContract(view.account.type),
      terminacion: view.account.last4,
    },
    campanaRetiro: view.withdrawalCampaign,
    puedeReingresar: view.canReenter,
    campanaPosibleReingreso: view.earliestReentryCampaign,
  };
}
