import { describe, expect, it } from 'vitest';
import { ApiError } from '@/shared/lib/http/api-error';
import { getErrorMessageKey } from './get-error-message-key';

const apiError = (status: number, code = 'ANY_CODE') =>
  new ApiError({ status, code, message: 'irrelevant' });

describe('getErrorMessageKey', () => {
  it.each([
    [apiError(0, 'NETWORK_ERROR'), 'network'],
    [apiError(0, 'TIMEOUT'), 'timeout'],
    [apiError(400, 'BAD_REQUEST'), 'badRequest'],
    [apiError(401), 'unauthorized'],
    [apiError(403, 'FORBIDDEN'), 'forbidden'],
    [apiError(404, 'ADVISOR_NOT_FOUND'), 'notFound'],
    [apiError(409), 'conflict'],
    [apiError(422, 'ADVISOR_ALREADY_ENROLLED'), 'businessRule'],
    [apiError(429, 'TOO_MANY_REQUESTS'), 'tooManyRequests'],
    [apiError(500, 'INTERNAL'), 'server'],
    [apiError(503, 'DATABASE_UNAVAILABLE'), 'server'],
    [apiError(418), 'unknown'],
    [new Error('boom'), 'unknown'],
    ['not even an error', 'unknown'],
  ])('maps %o to "%s"', (error, expectedKey) => {
    expect(getErrorMessageKey(error)).toBe(expectedKey);
  });
});
