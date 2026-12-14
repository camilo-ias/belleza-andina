import { data, type Params } from 'react-router';

/**
 * Reads a route parameter in a loader. A missing value means the URL identifies nothing:
 * it is reported as a 404, which RouteErrorBoundary shows as the not found page.
 */
export function requireParam(params: Params, name: string): string {
  const value = params[name];
  if (!value) throw data(null, { status: 404 });
  return value;
}
