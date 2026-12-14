import { useEffect } from 'react';
import {
  isRouteErrorResponse,
  useRevalidator,
  useRouteError,
} from 'react-router';
import { ErrorFallback } from '@/shared/components/feedback/error-fallback';
import { NotFound } from '@/shared/components/feedback/not-found';
import { logger } from '@/shared/lib/logger';

const isNotFound = (error: unknown) =>
  isRouteErrorResponse(error) && error.status === 404;

/**
 * Error boundary of the route table. A loader reports a missing resource with
 * `throw data(null, { status: 404 })`; anything else thrown by a loader or a page
 * shows a translated error with a "Try again" button that re-runs the loaders.
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const revalidator = useRevalidator();

  useEffect(() => {
    if (!isNotFound(error)) logger.error('Route error', error);
  }, [error]);

  if (isNotFound(error)) return <NotFound />;
  return (
    <ErrorFallback
      error={error}
      onRetry={() => {
        void revalidator.revalidate();
      }}
    />
  );
}
