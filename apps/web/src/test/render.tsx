import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, type RouteObject } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { routeTable } from '@/app/route-table';
import { createRouterContext } from '@/shared/lib/router/router-context';

/** A QueryClient for tests: without retries, so failures show up immediately. */
export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

interface RenderRouteOptions {
  /** Defaults to the app's route table. */
  routes?: RouteObject[];
  queryClient?: QueryClient;
}

/** Renders the routes at `path` with an in-memory router, wired like the real app. */
export function renderRoute(
  path: string,
  {
    routes = routeTable,
    queryClient = createTestQueryClient(),
  }: RenderRouteOptions = {},
) {
  const router = createMemoryRouter(routes, {
    initialEntries: [path],
    getContext: () => createRouterContext(queryClient),
  });
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...view, router, queryClient };
}
