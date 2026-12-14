import { ApplicationException } from '../../exceptions/application.exception.js';
import { ExceptionMapper, MappedError } from './exception-mapper.js';
import { STATUS_BY_KIND } from './status-by-kind.js';

export class ApplicationExceptionMapper extends ExceptionMapper<ApplicationException> {
  canHandle(exception: unknown): exception is ApplicationException {
    return exception instanceof ApplicationException;
  }

  handle(exception: ApplicationException): MappedError {
    const status = STATUS_BY_KIND[exception.kind];
    return status < 500
      ? {
          status,
          error: {
            code: exception.code,
            message: exception.message,
            details: exception.details,
          },
        }
      : { status, error: { code: exception.code } };
  }
}
