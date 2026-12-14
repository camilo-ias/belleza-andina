export type ClientErrorKind =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'BUSINESS_RULE';

export type ServerErrorKind = 'UNAVAILABLE' | 'TIMEOUT' | 'INTERNAL';

export type ErrorKind = ClientErrorKind | ServerErrorKind;

export interface ExceptionOptions {
  details?: Record<string, unknown>;
  cause?: unknown;
}

export abstract class ApplicationException extends Error {
  abstract readonly code: string;
  abstract readonly kind: ErrorKind;
  readonly details?: Record<string, unknown>;

  protected constructor(message: string, options: ExceptionOptions = {}) {
    super(message, { cause: options.cause });
    this.name = new.target.name;
    this.details = options.details;
  }
}
