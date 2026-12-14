import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../http/api-response.js';

export interface MappedError {
  status: HttpStatus;
  error: ApiError['error'];
}

export abstract class ExceptionMapper<T = unknown> {
  abstract canHandle(exception: unknown): exception is T;
  abstract handle(exception: T): MappedError;
}
