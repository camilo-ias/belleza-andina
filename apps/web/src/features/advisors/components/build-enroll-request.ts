import type {
  EnrollRequest,
  LookupRequest,
  WithdrawnLookup,
} from '../api/advisor.types';
import type { EnrollmentFormValues } from './enrollment-schema';

/**
 * Turns the form into the body of POST /asesoras. Empty optional values are left out so the
 * API keeps what is registered (re-entry). `withdrawn` is the lookup of a returning advisor.
 */
export function buildEnrollRequest(
  document: LookupRequest,
  values: EnrollmentFormValues,
  withdrawn: WithdrawnLookup | null,
): EnrollRequest {
  const request: EnrollRequest = {
    tipoDocumento: document.tipoDocumento,
    numeroDocumento: document.numeroDocumento,
    nombres: values.nombres.trim(),
    apellidos: values.apellidos.trim(),
    zona: values.zona,
  };

  if (!withdrawn) request.fechaNacimiento = values.fechaNacimiento;
  if (values.celular) request.celular = values.celular;

  const email = values.correo.trim();
  if (email) request.correo = email;
  // A returning advisor who had an email and emptied the field wants it removed.
  else if (withdrawn?.correo) request.correo = null;

  const { tipo, banco, numero } = values.cuenta;
  if (tipo && banco && numero) request.cuenta = { tipo, banco, numero };

  return request;
}
