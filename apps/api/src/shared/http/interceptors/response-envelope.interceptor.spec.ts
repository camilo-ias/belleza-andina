import { StreamableFile, type Type } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/internal';
import { lastValueFrom, of } from 'rxjs';
import { SkipEnvelope } from '../decorators/skip-envelope.decorator.js';
import { ResponseEnvelopeInterceptor } from './response-envelope.interceptor.js';

class OrdersController {
  list() {}

  @SkipEnvelope()
  exportCsv() {}
}

@SkipEnvelope()
class WebhooksController {
  receive() {}
}

function respond(
  result: unknown,
  controller: Type = OrdersController,
  handler: Function = OrdersController.prototype.list,
) {
  const interceptor = new ResponseEnvelopeInterceptor<unknown>(new Reflector());
  const context = new ExecutionContextHost([], controller, handler);
  return lastValueFrom(
    interceptor.intercept(context, { handle: () => of(result) }),
  );
}

describe('ResponseEnvelopeInterceptor', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('wraps what the handler returns in a success envelope', async () => {
    vi.setSystemTime(new Date('2026-01-15T10:00:00.000Z'));

    await expect(respond({ id: 1, customer: 'Ada' })).resolves.toEqual({
      success: true,
      data: { id: 1, customer: 'Ada' },
      timestamp: '2026-01-15T10:00:00.000Z',
    });
  });

  it.each([
    ['null', null],
    ['an empty list', []],
    ['false', false],
  ])('wraps %s too, so clients can always read data', async (_, result) => {
    await expect(respond(result)).resolves.toMatchObject({
      success: true,
      data: result,
    });
  });

  it('returns the raw result of a handler marked with @SkipEnvelope()', async () => {
    const csv = 'id,customer\n1,Ada';

    await expect(
      respond(csv, OrdersController, OrdersController.prototype.exportCsv),
    ).resolves.toBe(csv);
  });

  it('returns the raw result of every handler in a controller marked with @SkipEnvelope()', async () => {
    const result = { received: true };

    await expect(
      respond(result, WebhooksController, WebhooksController.prototype.receive),
    ).resolves.toBe(result);
  });

  it.each([
    ['a StreamableFile', new StreamableFile(Buffer.from('report'))],
    ['a Buffer', Buffer.from('report')],
  ])('returns %s untouched so it is sent as binary', async (_, file) => {
    await expect(respond(file)).resolves.toBe(file);
  });
});
