import { SpanStatusCode, trace, type Tracer } from '@opentelemetry/api';
import {
  ApplicationException,
  type ErrorKind,
} from '../exceptions/application.exception.js';
import { Traced } from './traced.decorator.js';

class TestException extends ApplicationException {
  readonly code = 'TEST_FAILURE';

  constructor(readonly kind: ErrorKind) {
    super('Something went wrong');
  }
}

class CreateThingHandler {
  readonly prefix = 'thing';

  @Traced()
  async execute(name: string): Promise<string> {
    return `${this.prefix}:${name}`;
  }

  @Traced('custom.name')
  async renamed(): Promise<void> {}

  @Traced()
  async fail(error: unknown): Promise<void> {
    throw error;
  }
}

function recordSpans() {
  const span = { recordException: vi.fn(), setStatus: vi.fn(), end: vi.fn() };
  const startActiveSpan = vi.fn(
    (_name: string, run: (activeSpan: typeof span) => unknown) => run(span),
  );
  vi.spyOn(trace, 'getTracer').mockReturnValue({
    startActiveSpan,
  } as unknown as Tracer);
  return { span, startActiveSpan };
}

describe('Traced', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('runs the method in a span named after its class and method', async () => {
    const { span, startActiveSpan } = recordSpans();

    const result = await new CreateThingHandler().execute('a');

    expect(result).toBe('thing:a');
    expect(startActiveSpan).toHaveBeenCalledWith(
      'CreateThingHandler.execute',
      expect.any(Function),
    );
    expect(span.end).toHaveBeenCalledOnce();
  });

  it('uses the given span name', async () => {
    const { startActiveSpan } = recordSpans();

    await new CreateThingHandler().renamed();

    expect(startActiveSpan).toHaveBeenCalledWith(
      'custom.name',
      expect.any(Function),
    );
  });

  it('marks the span as failed and rethrows an unexpected error', async () => {
    const { span } = recordSpans();
    const error = new Error('boom');

    await expect(new CreateThingHandler().fail(error)).rejects.toBe(error);

    expect(span.recordException).toHaveBeenCalledWith(error);
    expect(span.setStatus).toHaveBeenCalledWith({ code: SpanStatusCode.ERROR });
    expect(span.end).toHaveBeenCalledOnce();
  });

  it('records a client error without marking the span as failed', async () => {
    const { span } = recordSpans();
    const error = new TestException('NOT_FOUND');

    await expect(new CreateThingHandler().fail(error)).rejects.toBe(error);

    expect(span.recordException).toHaveBeenCalledWith(error);
    expect(span.setStatus).not.toHaveBeenCalled();
  });

  it('marks the span as failed for a server-side application error', async () => {
    const { span } = recordSpans();

    await expect(
      new CreateThingHandler().fail(new TestException('UNAVAILABLE')),
    ).rejects.toBeInstanceOf(TestException);

    expect(span.setStatus).toHaveBeenCalledWith({ code: SpanStatusCode.ERROR });
  });

  it('still works when OpenTelemetry is not running', async () => {
    await expect(new CreateThingHandler().execute('b')).resolves.toBe(
      'thing:b',
    );
  });
});
