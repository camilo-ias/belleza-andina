// Holds the OpenTelemetry SDK started by src/instrumentation.ts so Nest can flush it on shutdown.
// The app imports this file instead of instrumentation.ts: importing that one would start the SDK
// (for example in tests). Both see the same instance because ESM loads a module only once.

interface TelemetrySdk {
  shutdown(): Promise<void>;
}

let sdk: TelemetrySdk | undefined;

export function registerTelemetrySdk(started: TelemetrySdk): void {
  sdk = started;
}

/** Sends the telemetry still buffered. Does nothing when the SDK was not started. */
export async function shutdownTelemetry(): Promise<void> {
  await sdk?.shutdown();
  sdk = undefined;
}
