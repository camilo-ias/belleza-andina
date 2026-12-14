import {
  ApplicationException,
  type ExceptionOptions,
} from './application.exception.js';

export class ValidationException extends ApplicationException {
  readonly code = 'BAD_REQUEST';
  readonly kind = 'BAD_REQUEST';

  constructor(message = 'Validation failed', options: ExceptionOptions = {}) {
    super(message, options);
  }
}
