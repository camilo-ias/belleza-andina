import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import {
  InvalidAdvisorDataError,
  InvalidAdvisorFieldError,
} from '../../domain/advisor/advisor.errors.js';

/**
 * The contract answers a rule violation with `422 {"errores":[{campo,mensaje}]}`,
 * not with the generic error envelope. Scoped to this controller (see
 * `@UseFilters`), so the global filter keeps handling everything else.
 */
@Catch(InvalidAdvisorDataError, InvalidAdvisorFieldError)
export class AdvisorValidationExceptionFilter implements ExceptionFilter {
  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(
    exception: InvalidAdvisorDataError | InvalidAdvisorFieldError,
    host: ArgumentsHost,
  ) {
    const errors =
      exception instanceof InvalidAdvisorDataError
        ? exception.errors
        : [{ field: exception.field, message: exception.message }];

    this.adapterHost.httpAdapter.reply(
      host.switchToHttp().getResponse(),
      {
        errores: errors.map(({ field, message }) => ({
          campo: field,
          mensaje: message,
        })),
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}
