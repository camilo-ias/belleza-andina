/*
 * Contracts of POST /asesoras/consultas and POST /asesoras (AdvisorController in
 * apps/api/src/modules/advisors). They are plain JSON (no { success, data } envelope), in
 * Spanish because the public contract is.
 */

export const DOCUMENT_TYPES = ['CC', 'CE', 'PPT'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const ACCOUNT_TYPES = ['AHORROS', 'CORRIENTE', 'BILLETERA'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const BANKS = [
  'BANCOLOMBIA',
  'DAVIVIENDA',
  'BOGOTA',
  'BBVA',
  'NEQUI',
  'DAVIPLATA',
] as const;
export type Bank = (typeof BANKS)[number];

/** Zones of the cut (enunciado 4.1). The API validates them too. */
export const ZONES = ['ANT-03', 'ANT-07', 'VAL-02', 'CUN-11'] as const;

export interface LookupRequest {
  tipoDocumento: DocumentType;
  numeroDocumento: string;
}

/** The account as the API shows it: only the last 4 digits. */
export interface MaskedAccount {
  banco: string;
  tipo: string;
  terminacion: string;
}

export type LookupResponse =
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
      cuenta: MaskedAccount;
      campanaRetiro: string;
      puedeReingresar: boolean;
      campanaPosibleReingreso: string;
    };

export type WithdrawnLookup = Extract<LookupResponse, { estado: 'RETIRADA' }>;

export interface EnrollRequest {
  tipoDocumento: DocumentType;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  zona: string;
  /** New advisors only. */
  fechaNacimiento?: string;
  celular?: string;
  /** `null` clears the registered email; omitted keeps it. */
  correo?: string | null;
  cuenta?: { banco: string; tipo: string; numero: string };
}

export interface EnrollResponse {
  codigo: string;
  estado: 'ACTIVA';
  reingreso: boolean;
  campanaIngreso: string;
  cuenta: MaskedAccount;
}

/** Codes of the 409 answers of POST /asesoras (error envelope of the global filter). */
export const ADVISOR_ERROR_CODES = {
  alreadyActive: 'ADVISOR_ALREADY_ACTIVE',
  reentryNotAllowed: 'REENTRY_NOT_ALLOWED_YET',
  duplicate: 'DUPLICATE_ADVISOR',
  concurrentUpdate: 'CONCURRENT_ADVISOR_UPDATE',
} as const;
