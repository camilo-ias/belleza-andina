import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { isRetryable } from '@/shared/lib/http/api-error';
import { logger } from '@/shared/lib/logger';

const MAX_QUERY_RETRIES = 2;

/** Creates the QueryClient with the app's caching, retry and error-logging policy. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Data stays fresh for 30 s: moving between pages does not refetch it every time.
        staleTime: 30_000,
        // Retry only when it can help: no response or a 5xx. Never a 4xx.
        retry: (failureCount, error) =>
          failureCount < MAX_QUERY_RETRIES && isRetryable(error),
      },
      // Mutations are never retried automatically: the change could be applied twice.
      mutations: { retry: false },
    },
    queryCache: new QueryCache({
      onError: (error, query) => {
        logger.error('Query failed', { queryKey: query.queryKey, error });
      },
    }),
    mutationCache: new MutationCache({
      onError: (error) => {
        logger.error('Mutation failed', error);
      },
    }),
  });
}

export const queryClient = createQueryClient();
