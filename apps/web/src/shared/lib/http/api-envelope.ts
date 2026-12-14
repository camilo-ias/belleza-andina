import { isRecord } from '@/shared/utils/is-record';

/*
 * Response envelope of apps/api. Mirrors apps/api/src/shared/http/api-response.ts
 * (there the failure type is called ApiError; here that name belongs to the error class).
 */

export interface ApiSuccess<T> {
  success: true;
  data: T;
  timestamp: string;
}

export interface ApiFailureBody {
  code: string;
  /** Absent in 5xx responses: the API only sends the code of server errors. */
  message?: string;
  details?: unknown;
}

export interface ApiFailure {
  success: false;
  error: ApiFailureBody;
  timestamp: string;
}

export type ApiResponse<T = unknown> = ApiSuccess<T> | ApiFailure;

/** `data` may be missing: JSON drops it when a handler returns nothing. */
export function isApiSuccess<T>(payload: unknown): payload is ApiSuccess<T> {
  return isRecord(payload) && payload.success === true;
}

export function isApiFailure(payload: unknown): payload is ApiFailure {
  return (
    isRecord(payload) &&
    payload.success === false &&
    isRecord(payload.error) &&
    typeof payload.error.code === 'string'
  );
}
