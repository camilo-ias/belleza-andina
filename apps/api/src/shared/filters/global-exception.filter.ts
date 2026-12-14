import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { SpanStatusCode, trace, type Span } from '@opentelemetry/api';
import { EXCEPTION_MAPPERS } from './mapper/index.js';
import { UnknownExceptionMapper } from './mapper/unknown-exception.mapper.js';
import { ApiError } from '../http/api-response.js';
import { ApplicationException } from '../exceptions/application.exception.js';
import { TRACE_ID_HEADER } from '../../config/constants.js';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);
  private readonly fallbackMapper = new UnknownExceptionMapper();

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const { httpAdapter } = this.adapterHost;
    const response: unknown = host.switchToHttp().getResponse();

    const mapper =
      EXCEPTION_MAPPERS.find((candidate) => candidate.canHandle(exception)) ??
      this.fallbackMapper;
    const { status, error } = mapper.handle(exception);
    const isServerError = status >= HttpStatus.INTERNAL_SERVER_ERROR;

    // No span when OpenTelemetry is not running (tests, OTEL_SDK_DISABLED=true).
    const span = trace.getActiveSpan();
    if (span) {
      httpAdapter.setHeader(
        response,
        TRACE_ID_HEADER,
        span.spanContext().traceId,
      );
      if (isServerError) this.recordOnSpan(span, exception);
    }

    if (isServerError) this.logServerError(exception);

    const errorBody: ApiError = {
      success: false,
      error,
      timestamp: new Date().toISOString(),
    };

    httpAdapter.reply(response, errorBody, status);
  }

  // The filter swallows the exception, so without this the trace only shows a 500.
  private recordOnSpan(span: Span, exception: unknown) {
    span.recordException(
      exception instanceof Error ? exception : String(exception),
    );
    span.setStatus({ code: SpanStatusCode.ERROR });
  }

  // Structured fields (not text) so they can be filtered in the log backend.
  private logServerError(exception: unknown) {
    if (!(exception instanceof Error)) {
      this.logger.error(
        { thrown: String(exception) },
        'Non-error value thrown',
      );
      return;
    }

    const cause = this.describeCause(exception.cause);
    const context =
      exception instanceof ApplicationException
        ? { code: exception.code, details: exception.details, cause }
        : { cause };

    this.logger.error(
      { err: exception, ...context },
      `${exception.name}: ${exception.message}`,
    );
  }

  private describeCause(cause: unknown) {
    return cause instanceof Error ? `${cause.name}: ${cause.message}` : cause;
  }
}
