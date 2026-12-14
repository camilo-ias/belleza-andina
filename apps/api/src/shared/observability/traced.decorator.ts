import { SpanStatusCode, trace } from '@opentelemetry/api';
import {
  ApplicationException,
  type ServerErrorKind,
} from '../exceptions/application.exception.js';

const TRACER_NAME = 'api';

const SERVER_ERROR_KINDS: readonly ServerErrorKind[] = [
  'UNAVAILABLE',
  'TIMEOUT',
  'INTERNAL',
];

/**
 * Wraps an async method in its own span, named `Class.method` unless a name is given.
 * Use it on the `execute` method of command, query and event handlers: the automatic
 * instrumentation only sees HTTP, Express and the database, not the application layer.
 *
 * A client error (an ApplicationException such as NOT_FOUND) is recorded on the span but does
 * not mark it as failed, because it is an expected outcome. Any other error marks it as failed.
 */
export function Traced(name?: string): MethodDecorator {
  return (target, propertyKey, descriptor: PropertyDescriptor) => {
    const original = descriptor.value as (...args: unknown[]) => unknown;
    const spanName =
      name ?? `${target.constructor.name}.${String(propertyKey)}`;

    descriptor.value = function (this: unknown, ...args: unknown[]) {
      const tracer = trace.getTracer(TRACER_NAME);
      return tracer.startActiveSpan(spanName, async (span) => {
        try {
          return await original.apply(this, args);
        } catch (error) {
          span.recordException(error instanceof Error ? error : String(error));
          if (!isClientError(error)) {
            span.setStatus({ code: SpanStatusCode.ERROR });
          }
          throw error;
        } finally {
          span.end();
        }
      });
    };
    return descriptor;
  };
}

function isClientError(error: unknown): boolean {
  return (
    error instanceof ApplicationException &&
    !SERVER_ERROR_KINDS.includes(error.kind as ServerErrorKind)
  );
}
