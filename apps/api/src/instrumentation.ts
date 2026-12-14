// OpenTelemetry bootstrap. It must run before Nest and before any instrumented library
// (http, express, pg, pino) is loaded, so it is not imported by the app: Node loads it with
// `--import ./dist/instrumentation.js` (see the start scripts in package.json and the Dockerfile).
//
// Exporters, endpoint and service name come from the standard OTEL_* environment variables
// (OTEL_EXPORTER_OTLP_ENDPOINT, OTEL_SERVICE_NAME...). OTEL_SDK_DISABLED=true turns it off.
import { register } from 'node:module';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { ExpressLayerType } from '@opentelemetry/instrumentation-express';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { registerTelemetrySdk } from './shared/observability/telemetry.js';

// This project is ESM: libraries loaded with `import` are only patched through this loader hook.
register('@opentelemetry/instrumentation/hook.mjs', import.meta.url);

// Probes are called every few seconds and would bury the useful traces.
const UNTRACED_PATHS = new Set(['/health', '/health/ready']);

const sdk = new NodeSDK({
  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-http': {
        ignoreIncomingRequestHook: (request) =>
          UNTRACED_PATHS.has(request.url?.split('?')[0] ?? ''),
      },
      // One span per Express middleware (cors, body parsers...) buries the route and its handler.
      '@opentelemetry/instrumentation-express': {
        ignoreLayersType: [ExpressLayerType.MIDDLEWARE],
      },
      // Express 5 runs on `router`, whose spans duplicate the Express ones.
      '@opentelemetry/instrumentation-router': { enabled: false },
      // Does not support Nest 12; handler spans come from @Traced instead.
      '@opentelemetry/instrumentation-nestjs-core': { enabled: false },
      // Low-level noise: every file read, DNS lookup and socket.
      '@opentelemetry/instrumentation-fs': { enabled: false },
      '@opentelemetry/instrumentation-dns': { enabled: false },
      '@opentelemetry/instrumentation-net': { enabled: false },
    }),
  ],
});

sdk.start();
registerTelemetrySdk(sdk);
