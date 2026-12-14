import { HttpException, HttpStatus } from '@nestjs/common';
import { ExceptionMapper, MappedError } from './exception-mapper.js';

export class HttpExceptionMapper extends ExceptionMapper<HttpException> {
  canHandle(exception: unknown): exception is HttpException {
    return exception instanceof HttpException;
  }

  handle(exception: HttpException): MappedError {
    const status = exception.getStatus();

    if (status >= 500) return { status, error: { code: 'INTERNAL' } };

    const code = HttpStatus[status] ?? 'HTTP_ERROR';

    const response = exception.getResponse();
    if (typeof response === 'string')
      return { status, error: { code, message: response } };

    const { message } = response as { message?: string | string[] };
    return Array.isArray(message)
      ? {
          status,
          error: {
            code,
            message: 'Validation failed',
            details: { errors: message },
          },
        }
      : { status, error: { code, message: message ?? exception.message } };
  }
}
