/**
 * Single source of truth for the app's URLs. Build every link, navigation and redirect with
 * these helpers instead of writing paths by hand, so renaming a route is a one-line change.
 * Keep it in sync with the route table in src/app/route-table.ts.
 */
export const paths = {
  home: () => '/',
  advisorEnrollment: () => '/asesoras/inscripcion',
} as const;
