import { type ExceptionOptions } from './application.exception.js';
import { OperationalException } from './operational.exception.js';

export class DatabaseUnavailableException extends OperationalException {
  readonly code = 'DATABASE_UNAVAILABLE';
  readonly kind = 'UNAVAILABLE';

  constructor(
    message = 'Database is unavailable',
    options: ExceptionOptions = {},
  ) {
    super(message, options);
  }
}
