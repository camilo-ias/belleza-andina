import type { QueryClient } from '@tanstack/react-query';
import { createContext, RouterContextProvider } from 'react-router';

/**
 * Gives loaders and middleware access to the QueryClient without importing it from app/:
 * `context.get(queryClientContext).ensureQueryData(...)`.
 */
export const queryClientContext = createContext<QueryClient>();

/** Builds the context React Router hands to loaders and middleware on every navigation. */
export function createRouterContext(
  queryClient: QueryClient,
): RouterContextProvider {
  const context = new RouterContextProvider();
  context.set(queryClientContext, queryClient);
  return context;
}
