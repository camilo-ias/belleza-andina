import { ApplicationExceptionMapper } from './application-exception.mapper.js';
import { ExceptionMapper } from './exception-mapper.js';
import { HttpExceptionMapper } from './http-exception.mapper.js';

export const EXCEPTION_MAPPERS: ExceptionMapper[] = [
  new ApplicationExceptionMapper(),
  new HttpExceptionMapper(),
];
