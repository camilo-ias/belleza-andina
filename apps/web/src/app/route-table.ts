import { redirect, type RouteObject } from 'react-router';
import { RootLayout } from '@/routes/root-layout';
import { RouteErrorBoundary } from '@/routes/route-error-boundary';
import { paths } from '@/shared/config/paths';
import { PageLoader } from '@/shared/components/feedback/page-loader';

/**
 * The app's routes. Pages are modules in src/routes/ loaded on demand with `lazy`
 * (one bundle per page): each exports `Component` and, when needed, `loader`, `ErrorBoundary`…
 *
 * To add a page: create its module in src/routes/, register it here and add its URL to
 * `paths` (src/shared/config/paths.ts).
 */
export const routeTable: RouteObject[] = [
  {
    path: '/',
    Component: RootLayout,
    // Errors in the layout itself. Errors in pages are caught below, inside the layout.
    ErrorBoundary: RouteErrorBoundary,
    // First load, while the page module (and later its loader data) arrives.
    HydrateFallback: PageLoader,
    children: [
      {
        // Pathless route: page errors render inside the layout, so header and navigation stay.
        ErrorBoundary: RouteErrorBoundary,
        children: [
          // The leaders' main screen is the enrollment.
          { index: true, loader: () => redirect(paths.advisorEnrollment()) },
          {
            path: 'asesoras/inscripcion',
            lazy: () => import('@/routes/advisors/advisor-enrollment.route'),
          },
          { path: '*', lazy: () => import('@/routes/not-found.route') },
        ],
      },
    ],
  },
];
