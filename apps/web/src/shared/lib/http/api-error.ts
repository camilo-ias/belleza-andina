import { isRecord } from '@/shared/utils/is-record';
import { isApiFailure } from './api-envelope';

/** Codes this client uses when the API could not answer with its error envelope. */
export type ClientErrorCode =
  'NETWORK_ERROR' | 'TIMEOUT' | 'HTTP_ERROR' | 'INVALID_RESPONSE';

interface ApiErrorInit {
  status: number;
  code: string;
  message: string;
  details?: unknown;
  cause?: unknown;
}

/**
 * Every failed API call ends up as an ApiError: error envelopes from the API, responses
 * without the envelope (e.g. the proxy answering while the API is down), network failures
 * and timeouts. `message` is for developers and logs; show users a text based on `code`.
 */
export class ApiError extends Error {
  /** HTTP status, or 0 when no response arrived (network failure, timeout). */
  readonly status: number;
  /** Code from the API (e.g. ADVISOR_NOT_FOUND, BAD_REQUEST) or a ClientErrorCode. */
  readonly code: string;
  readonly details: unknown;

  constructor({ status, code, message, details, cause }: ApiErrorInit) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /**
   * Validation errors per field (`details.fields` of the API's ValidationPipe), keyed by
   * dotted path ("title", "items.0.name"): the same naming React Hook Form uses.
   */
  get fieldErrors(): Record<string, string[]> | undefined {
    if (!isRecord(this.details) || !isRecord(this.details.fields))
      return undefined;

    const entries = Object.entries(this.details.fields).filter(
      (entry): entry is [string, string[]] =>
        Array.isArray(entry[1]) &&
        entry[1].every((message) => typeof message === 'string'),
    );
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  }

  /** Builds the error for a response that was not a success envelope. */
  static fromResponse(status: number, payload: unknown): ApiError {
    // Plain-contract validation answer: { errores: [{ campo, mensaje }] }. Normalised to the
    // `details.fields` shape so `fieldErrors` works the same for every endpoint.
    const fields = parseSpanishValidationErrors(payload);
    if (fields) {
      return new ApiError({
        status,
        code: 'VALIDATION_ERROR',
        message: `Request failed with status ${status}`,
        details: { fields },
      });
    }

    if (isApiFailure(payload)) {
      return new ApiError({
        status,
        code: payload.error.code,
        message:
          payload.error.message ?? `Request failed with status ${status}`,
        details: payload.error.details,
      });
    }

    const isSuccessStatus = status >= 200 && status < 300;
    return new ApiError({
      status,
      code: isSuccessStatus ? 'INVALID_RESPONSE' : 'HTTP_ERROR',
      message: isSuccessStatus
        ? `Unexpected response format (status ${status})`
        : `Request failed with status ${status}`,
    });
  }

  /** Builds the error for a request that got no response. */
  static network(
    cause: unknown,
    { timedOut }: { timedOut: boolean },
  ): ApiError {
    return new ApiError({
      status: 0,
      code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: timedOut
        ? 'The request timed out'
        : 'The request could not reach the server',
      cause,
    });
  }
}

function parseSpanishValidationErrors(
  payload: unknown,
): Record<string, string[]> | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.errores)) return undefined;
  const fields: Record<string, string[]> = {};
  for (const item of payload.errores as unknown[]) {
    if (
      isRecord(item) &&
      typeof item.campo === 'string' &&
      typeof item.mensaje === 'string'
    ) {
      (fields[item.campo] ??= []).push(item.mensaje);
    }
  }
  return Object.keys(fields).length > 0 ? fields : undefined;
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Retrying makes sense without a response or when the server failed (5xx); never for 4xx. */
export function isRetryable(error: unknown): boolean {
  return isApiError(error) && (error.status === 0 || error.status >= 500);
}
