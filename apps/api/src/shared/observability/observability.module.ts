import { Module, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { LoggerModule } from 'nestjs-pino';
import { shutdownTelemetry } from './telemetry.js';

// Same probes that src/instrumentation.ts leaves out of the traces.
const UNLOGGED_PATHS = new Set(['/health', '/health/ready']);

/**
 * Logs with pino (JSON in production, readable lines in development) and flushes the
 * OpenTelemetry SDK when the app shuts down. Each log line gets the trace_id and span_id of the
 * current request, and is also sent to the OpenTelemetry collector, by the pino instrumentation
 * that src/instrumentation.ts loads.
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.getOrThrow<string>('app.logLevel'),
          // pino-pretty is a dev dependency: never used in the production image.
          transport:
            process.env.NODE_ENV === 'production'
              ? undefined
              : {
                  target: 'pino-pretty',
                  options: { singleLine: true, ignore: 'pid,hostname' },
                },
          customLogLevel: (_request, response, error) => {
            if (error || response.statusCode >= 500) return 'error';
            if (response.statusCode >= 400) return 'warn';
            return 'info';
          },
          autoLogging: {
            ignore: (request: IncomingMessage) =>
              UNLOGGED_PATHS.has(request.url?.split('?')[0] ?? ''),
          },
          // Request logs carry only what helps to debug: never bodies, headers or cookies.
          serializers: {
            req: (request: IncomingMessage & { id?: unknown }) => ({
              id: request.id,
              method: request.method,
              url: request.url,
            }),
            res: (response: ServerResponse) => ({
              statusCode: response.statusCode,
            }),
          },
          // Safety net in case someone logs a request or response object by hand.
          redact: [
            'req.headers.authorization',
            'req.headers.cookie',
            'res.headers["set-cookie"]',
          ],
        },
      }),
    }),
  ],
})
export class ObservabilityModule implements OnApplicationShutdown {
  async onApplicationShutdown(): Promise<void> {
    await shutdownTelemetry();
  }
}
