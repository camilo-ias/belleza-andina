// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, isRetryable } from './api-error';
import { API_VERSION, http } from './http-client';

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const TIMESTAMP = '2026-12-13T12:00:00.000Z';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const success = (data?: unknown) => ({
  success: true,
  data,
  timestamp: TIMESTAMP,
});
const failure = (error: Record<string, unknown>) => ({
  success: false,
  error,
  timestamp: TIMESTAMP,
});

/** The URL and options of the only fetch call. */
function sentRequest() {
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, init] = fetchMock.mock.calls[0] ?? [];
  return { url, init, headers: init?.headers as Record<string, string> };
}

/** Awaits a request that must fail and returns its ApiError. */
async function failureOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => new Error('Expected the request to fail'),
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

/** A fetch that never answers on its own: it only rejects when its signal aborts. */
function hangingFetch(
  _input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  });
}

describe('http client', () => {
  describe('successful responses', () => {
    it('returns the data of the success envelope', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(200, success({ id: '1', name: 'Ana' })),
      );

      await expect(http.get('/asesoras/1')).resolves.toEqual({
        id: '1',
        name: 'Ana',
      });

      const { url, init, headers } = sentRequest();
      expect(url).toBe('/api/asesoras/1');
      expect(init?.method).toBe('GET');
      expect(headers).toEqual({
        Accept: 'application/json',
        'Api-Version': API_VERSION,
      });
    });

    it('sends the body as JSON', async () => {
      fetchMock.mockResolvedValue(jsonResponse(201, success({ id: '1' })));

      await expect(http.post('/asesoras', { name: 'Ana' })).resolves.toEqual({
        id: '1',
      });

      const { init, headers } = sentRequest();
      expect(init?.method).toBe('POST');
      expect(init?.body).toBe('{"name":"Ana"}');
      expect(headers['Content-Type']).toBe('application/json');
    });

    it('resolves to undefined for 204 No Content', async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

      await expect(http.patch('/asesoras/1/retire')).resolves.toBeUndefined();
    });

    it('resolves to undefined when the envelope has no data', async () => {
      fetchMock.mockResolvedValue(jsonResponse(201, success()));

      await expect(http.post('/asesoras/1/archive')).resolves.toBeUndefined();
    });
  });

  describe('errors', () => {
    it('keeps the code, message and details of an API error', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(
          404,
          failure({
            code: 'ADVISOR_NOT_FOUND',
            message: 'Advisor 1 was not found',
            details: { id: '1' },
          }),
        ),
      );

      const error = await failureOf(http.get('/asesoras/1'));

      expect(error).toMatchObject({
        status: 404,
        code: 'ADVISOR_NOT_FOUND',
        message: 'Advisor 1 was not found',
        details: { id: '1' },
      });
      expect(error.fieldErrors).toBeUndefined();
      expect(isRetryable(error)).toBe(false);
    });

    it('exposes validation errors per field', async () => {
      const fields = {
        title: ['title should not be empty'],
        'items.0.name': ['name is required'],
      };
      fetchMock.mockResolvedValue(
        jsonResponse(
          400,
          failure({
            code: 'BAD_REQUEST',
            message: 'Validation failed',
            details: { fields },
          }),
        ),
      );

      const error = await failureOf(http.post('/asesoras', { name: '' }));

      expect(error.code).toBe('BAD_REQUEST');
      expect(error.fieldErrors).toEqual(fields);
    });

    it('handles a server error that only carries a code', async () => {
      fetchMock.mockResolvedValue(
        jsonResponse(503, failure({ code: 'DATABASE_UNAVAILABLE' })),
      );

      const error = await failureOf(http.get('/asesoras/1'));

      expect(error).toMatchObject({
        status: 503,
        code: 'DATABASE_UNAVAILABLE',
      });
      expect(error.message).toBe('Request failed with status 503');
      expect(isRetryable(error)).toBe(true);
    });

    it('reports HTTP_ERROR when an error response is not an envelope', async () => {
      fetchMock.mockResolvedValue(new Response('Bad Gateway', { status: 502 }));

      const error = await failureOf(http.get('/asesoras/1'));

      expect(error).toMatchObject({ status: 502, code: 'HTTP_ERROR' });
    });

    it('reports INVALID_RESPONSE when a success response is not an envelope', async () => {
      fetchMock.mockResolvedValue(jsonResponse(200, { id: '1' }));

      const error = await failureOf(http.get('/asesoras/1'));

      expect(error).toMatchObject({ status: 200, code: 'INVALID_RESPONSE' });
    });

    it('reports NETWORK_ERROR when the server cannot be reached', async () => {
      const cause = new TypeError('fetch failed');
      fetchMock.mockRejectedValue(cause);

      const error = await failureOf(http.get('/asesoras/1'));

      expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR', cause });
      expect(isRetryable(error)).toBe(true);
    });

    it('reports TIMEOUT when the API takes too long', async () => {
      fetchMock.mockImplementation(hangingFetch);

      const error = await failureOf(http.get('/asesoras/1', { timeoutMs: 20 }));

      expect(error).toMatchObject({ status: 0, code: 'TIMEOUT' });
    });

    it('rejects with the abort reason, not an ApiError, when the caller cancels', async () => {
      fetchMock.mockImplementation(hangingFetch);
      const controller = new AbortController();

      const pending = http.get('/asesoras/1', { signal: controller.signal });
      controller.abort();

      const reason = await pending.catch((error: unknown) => error);
      expect(reason).not.toBeInstanceOf(ApiError);
      expect(reason).toMatchObject({ name: 'AbortError' });
    });
  });

  describe('isRetryable', () => {
    it('is false for anything that is not an ApiError', () => {
      expect(isRetryable(new Error('boom'))).toBe(false);
    });
  });
});
