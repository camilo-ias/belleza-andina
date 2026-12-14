import { env } from '@/shared/config/env';
import { isApiSuccess } from './api-envelope';
import { ApiError } from './api-error';

/** Version of the API contract this frontend understands. Sent on every request. */
export const API_VERSION = '1';
const API_VERSION_HEADER = 'Api-Version';
const DEFAULT_TIMEOUT_MS = 15_000;

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  /** Sent as JSON. */
  body?: unknown;
  /** Cancels the request. TanStack Query passes one to every query function. */
  signal?: AbortSignal;
  timeoutMs?: number;
  /**
   * Whether the API wraps its answer in `{ success, data }`. Defaults to true. Endpoints whose
   * public contract is plain JSON (e.g. /asesoras) opt out: the body itself is the result.
   */
  envelope?: boolean;
}

/**
 * Calls the API and resolves to the `data` of its success envelope (undefined for 204).
 * Rejects with an ApiError for anything else; a request cancelled through `signal` rejects
 * with the abort reason instead. `path` is relative to the API, e.g. "/asesoras/123".
 */
export async function request<T>(
  method: HttpMethod,
  path: string,
  {
    body,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    envelope = true,
  }: RequestOptions = {},
): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const headers: Record<string, string> = {
    Accept: 'application/json',
    [API_VERSION_HEADER]: API_VERSION,
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  let payload: unknown;
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal,
    });

    // 204 No Content has no body (e.g. PATCH /asesoras/:id/retire).
    if (response.status === 204) return undefined as T;

    payload = await readJson(response);
  } catch (cause) {
    if (signal?.aborted) throw cause; // cancelled by the caller: not an API failure
    throw ApiError.network(cause, { timedOut: timeoutSignal.aborted });
  }

  if (response.ok && !envelope && payload !== null) return payload as T;
  if (response.ok && envelope && isApiSuccess<T>(payload)) return payload.data;
  throw ApiError.fromResponse(response.status, payload);
}

/** Parses the body as JSON. Null when it is empty or not JSON (e.g. an error page from a proxy). */
async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

type NoBodyOptions = Omit<RequestOptions, 'body'>;

export const http = {
  get: <T>(path: string, options?: NoBodyOptions) =>
    request<T>('GET', path, options),
  post: <T>(path: string, body?: unknown, options?: NoBodyOptions) =>
    request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: NoBodyOptions) =>
    request<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: NoBodyOptions) =>
    request<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: NoBodyOptions) =>
    request<T>('DELETE', path, options),
};
