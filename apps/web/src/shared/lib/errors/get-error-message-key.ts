import { isApiError } from '@/shared/lib/http/api-error';

/** Generic messages, translated under `errors.*` in the common namespace. */
export type GenericErrorKey =
  | 'network'
  | 'timeout'
  | 'badRequest'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'businessRule'
  | 'tooManyRequests'
  | 'server'
  | 'unknown';

const KEY_BY_STATUS: Partial<Record<number, GenericErrorKey>> = {
  400: 'badRequest',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'notFound',
  409: 'conflict',
  422: 'businessRule',
  429: 'tooManyRequests',
};

/**
 * Picks the generic message for any error, based on its code and HTTP status (never on the
 * API's `message`, which is in English and absent for 5xx). Features translate their own codes
 * (e.g. ADVISOR_ALREADY_ENROLLED) first and fall back to this.
 */
export function getErrorMessageKey(error: unknown): GenericErrorKey {
  if (!isApiError(error)) return 'unknown';
  if (error.code === 'TIMEOUT') return 'timeout';
  if (error.status === 0) return 'network';
  if (error.status >= 500) return 'server';
  return KEY_BY_STATUS[error.status] ?? 'unknown';
}
