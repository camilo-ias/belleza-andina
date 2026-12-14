import { HttpStatus } from '@nestjs/common';
import { ExceptionMapper, MappedError } from './exception-mapper.js';

export class UnknownExceptionMapper extends ExceptionMapper<unknown> {
  canHandle(_exception: unknown): _exception is unknown {
    return true;
  }

  handle(): MappedError {
    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      error: { code: 'INTERNAL' },
    };
  }
}
