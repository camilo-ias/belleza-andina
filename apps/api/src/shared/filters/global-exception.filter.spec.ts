import { Logger } from '@nestjs/common';
// The filter must also answer exceptions that Nest itself raises (unknown
// routes, guards, body parser, throttler), so these tests need them.
/* oxlint-disable no-restricted-imports */
import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
/* oxlint-enable no-restricted-imports */
import { HttpAdapterHost } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/internal';
import { SpanStatusCode, trace, type Span } from '@opentelemetry/api';
import type { MockInstance } from 'vitest';
import {
  ApplicationException,
  type ErrorKind,
  type ExceptionOptions,
} from '../exceptions/application.exception.js';
import { DatabaseUnavailableException } from '../exceptions/database-unavailable.exception.js';
import type { ApiError } from '../http/api-response.js';
import { GlobalExceptionFilter } from './global-exception.filter.js';

class TestException extends ApplicationException {
  readonly code = 'TEST_FAILURE';

  constructor(
    readonly kind: ErrorKind,
    message = 'Something went wrong',
    options?: ExceptionOptions,
  ) {
    super(message, options);
  }
}

function createFilter() {
  const reply =
    vi.fn<(response: unknown, body: ApiError, status: number) => void>();
  const setHeader =
    vi.fn<(response: unknown, name: string, value: string) => void>();
  const adapterHost = {
    httpAdapter: { reply, setHeader },
  } as unknown as HttpAdapterHost;
  return { filter: new GlobalExceptionFilter(adapterHost), reply, setHeader };
}

function respondTo(exception: unknown) {
  const { filter, reply } = createFilter();
  filter.catch(exception, new ExecutionContextHost([{}, {}]));
  const [, body, status] = reply.mock.calls[0];
  return { status, error: body.error };
}

function databaseDown() {
  return new DatabaseUnavailableException('Readiness check failed', {
    details: { host: 'db.internal' },
    cause: new Error('connect ECONNREFUSED'),
  });
}

describe('GlobalExceptionFilter', () => {
  let errorLog: MockInstance<Logger['error']>;

  beforeEach(() => {
    errorLog = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('replies to the current request with the error envelope', () => {
    vi.setSystemTime(new Date('2026-01-15T10:00:00.000Z'));
    const { filter, reply } = createFilter();
    const response = {};

    filter.catch(
      new TestException('CONFLICT', 'Email already registered'),
      new ExecutionContextHost([{}, response]),
    );

    expect(reply).toHaveBeenCalledWith(
      response,
      {
        success: false,
        error: { code: 'TEST_FAILURE', message: 'Email already registered' },
        timestamp: '2026-01-15T10:00:00.000Z',
      },
      409,
    );
  });

  describe('application exceptions', () => {
    it.each<[ErrorKind, number]>([
      ['BAD_REQUEST', 400],
      ['UNAUTHORIZED', 401],
      ['FORBIDDEN', 403],
      ['NOT_FOUND', 404],
      ['CONFLICT', 409],
      ['BUSINESS_RULE', 422],
      ['UNAVAILABLE', 503],
      ['TIMEOUT', 504],
      ['INTERNAL', 500],
    ])('answers a %s error with HTTP %i', (kind, status) => {
      expect(respondTo(new TestException(kind)).status).toBe(status);
    });

    it('tells the client the code, message and details of a client error', () => {
      const exception = new TestException(
        'NOT_FOUND',
        'Order 42 was not found',
        {
          details: { orderId: '42' },
        },
      );

      expect(respondTo(exception).error).toEqual({
        code: 'TEST_FAILURE',
        message: 'Order 42 was not found',
        details: { orderId: '42' },
      });
    });

    it('only tells the client the code of a server error', () => {
      expect(respondTo(databaseDown()).error).toEqual({
        code: 'DATABASE_UNAVAILABLE',
      });
    });
  });

  describe('HTTP exceptions raised by Nest', () => {
    it('keeps the status and message of a client error', () => {
      expect(respondTo(new NotFoundException('Cannot GET /missing'))).toEqual({
        status: 404,
        error: { code: 'NOT_FOUND', message: 'Cannot GET /missing' },
      });
    });

    it('supports exceptions created with a plain string response', () => {
      expect(
        respondTo(new HttpException('Too many requests, slow down', 429)),
      ).toEqual({
        status: 429,
        error: {
          code: 'TOO_MANY_REQUESTS',
          message: 'Too many requests, slow down',
        },
      });
    });

    it('groups a list of messages as validation errors', () => {
      const exception = new BadRequestException([
        'name must be a string',
        'email must be an email',
      ]);

      expect(respondTo(exception)).toEqual({
        status: 400,
        error: {
          code: 'BAD_REQUEST',
          message: 'Validation failed',
          details: {
            errors: ['name must be a string', 'email must be an email'],
          },
        },
      });
    });

    it('falls back to a generic code for a status without a standard name', () => {
      expect(
        respondTo(new HttpException('Client closed request', 499)),
      ).toEqual({
        status: 499,
        error: { code: 'HTTP_ERROR', message: 'Client closed request' },
      });
    });

    it('keeps the status of a server error but hides its message', () => {
      const exception = new BadGatewayException(
        'Payment provider returned 500',
      );

      expect(respondTo(exception)).toEqual({
        status: 502,
        error: { code: 'INTERNAL' },
      });
    });
  });

  describe('unexpected errors', () => {
    it('hides an unexpected error behind a generic 500', () => {
      const exception = new TypeError(
        "Cannot read properties of undefined (reading 'id')",
      );

      expect(respondTo(exception)).toEqual({
        status: 500,
        error: { code: 'INTERNAL' },
      });
    });

    it('answers a thrown value that is not an Error with a generic 500', () => {
      expect(respondTo('boom')).toEqual({
        status: 500,
        error: { code: 'INTERNAL' },
      });
    });
  });

  describe('logging', () => {
    it('logs the message, details and cause that a server error hides from the client', () => {
      const exception = databaseDown();

      respondTo(exception);

      expect(errorLog).toHaveBeenCalledExactlyOnceWith(
        {
          err: exception,
          code: 'DATABASE_UNAVAILABLE',
          details: { host: 'db.internal' },
          cause: 'Error: connect ECONNREFUSED',
        },
        'DatabaseUnavailableException: Readiness check failed',
      );
    });

    it('logs an unexpected error with the error itself, so its stack trace is kept', () => {
      const exception = new TypeError(
        "Cannot read properties of undefined (reading 'id')",
      );

      respondTo(exception);

      expect(errorLog).toHaveBeenCalledWith(
        expect.objectContaining({ err: exception }),
        expect.stringContaining(exception.message),
      );
    });

    it('logs a thrown value that is not an Error', () => {
      respondTo('boom');

      expect(errorLog).toHaveBeenCalledWith(
        { thrown: 'boom' },
        'Non-error value thrown',
      );
    });

    it('does not log client errors', () => {
      respondTo(new TestException('NOT_FOUND'));
      respondTo(new NotFoundException('Cannot GET /missing'));

      expect(errorLog).not.toHaveBeenCalled();
    });
  });

  describe('tracing', () => {
    const TRACE_ID = '0af7651916cd43dd8448eb211c80319c';

    function withActiveSpan() {
      const span = {
        spanContext: () => ({ traceId: TRACE_ID }),
        recordException: vi.fn(),
        setStatus: vi.fn(),
      };
      vi.spyOn(trace, 'getActiveSpan').mockReturnValue(span as unknown as Span);
      return span;
    }

    function respondWithHeaders(exception: unknown) {
      const { filter, setHeader } = createFilter();
      const response = {};
      filter.catch(exception, new ExecutionContextHost([{}, response]));
      return { setHeader, response };
    }

    it('tells the client the trace id of a failed request', () => {
      withActiveSpan();

      const { setHeader, response } = respondWithHeaders(
        new TestException('NOT_FOUND'),
      );

      expect(setHeader).toHaveBeenCalledWith(response, 'X-Trace-Id', TRACE_ID);
    });

    it('records a server error on the trace, since the filter swallows it', () => {
      const span = withActiveSpan();
      const exception = databaseDown();

      respondWithHeaders(exception);

      expect(span.recordException).toHaveBeenCalledWith(exception);
      expect(span.setStatus).toHaveBeenCalledWith({
        code: SpanStatusCode.ERROR,
      });
    });

    it('does not mark the trace as failed for a client error', () => {
      const span = withActiveSpan();

      respondWithHeaders(new TestException('NOT_FOUND'));

      expect(span.recordException).not.toHaveBeenCalled();
      expect(span.setStatus).not.toHaveBeenCalled();
    });

    it('sends no trace id when tracing is off', () => {
      const { setHeader } = respondWithHeaders(databaseDown());

      expect(setHeader).not.toHaveBeenCalled();
    });
  });
});
