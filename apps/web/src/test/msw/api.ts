import { HttpResponse } from 'msw';

/** Pattern for an API endpoint as the app calls it: through the /api proxy, on any origin. */
export function apiPath(path: string): string {
  return `*/api${path}`;
}

/** A response in the API's success envelope. */
export function apiSuccess(data?: unknown, init?: ResponseInit) {
  return HttpResponse.json(
    { success: true, data, timestamp: new Date().toISOString() },
    init,
  );
}

/** A response in the API's error envelope (5xx responses only carry the code). */
export function apiFailure(
  status: number,
  error: { code: string; message?: string; details?: unknown },
) {
  return HttpResponse.json(
    { success: false, error, timestamp: new Date().toISOString() },
    { status },
  );
}
