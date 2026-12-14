import { env } from '@/shared/config/env';

/**
 * The only place that writes to the console (enforced by the `no-console` lint rule).
 * To send errors to a monitoring service later (Sentry or similar), change this file only.
 */
export const logger = {
  /** Development only. */
  debug(message: string, ...context: unknown[]) {
    if (env.isDev) console.debug(message, ...context);
  },
  /** Development only. */
  info(message: string, ...context: unknown[]) {
    if (env.isDev) console.info(message, ...context);
  },
  warn(message: string, ...context: unknown[]) {
    console.warn(message, ...context);
  },
  error(message: string, ...context: unknown[]) {
    console.error(message, ...context);
  },
};

/** Logs errors nobody caught: exceptions outside React and rejected promises without a handler. */
export function installGlobalErrorHandlers(
  target: Window = window,
): () => void {
  const onError = (event: ErrorEvent) => {
    logger.error('Uncaught error', event.error ?? event.message);
  };
  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    logger.error('Unhandled promise rejection', event.reason);
  };

  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onUnhandledRejection);

  return () => {
    target.removeEventListener('error', onError);
    target.removeEventListener('unhandledrejection', onUnhandledRejection);
  };
}
