import {
  ApplicationException,
  type ServerErrorKind,
} from './application.exception.js';

/**
 * Failures of the system itself (external services, persistence, etc.).
 * Only `code` reaches the client; message, details and cause are logged.
 */
export abstract class OperationalException extends ApplicationException {
  abstract override readonly kind: ServerErrorKind;
}
