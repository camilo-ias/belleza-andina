import {
  ApplicationException,
  type ClientErrorKind,
} from './application.exception.js';

export abstract class DomainException extends ApplicationException {
  abstract override readonly kind: ClientErrorKind;
}
