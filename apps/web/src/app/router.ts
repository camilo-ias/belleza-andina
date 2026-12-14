import { createBrowserRouter } from 'react-router';
import { createRouterContext } from '@/shared/lib/router/router-context';
import { queryClient } from './query-client';
import { routeTable } from './route-table';

/** Created once, outside React, as React Router requires for data routers. */
export const router = createBrowserRouter(routeTable, {
  // Every navigation gets a fresh context holding the QueryClient, for loaders and middleware.
  getContext: () => createRouterContext(queryClient),
});
