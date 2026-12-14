import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { data, type LoaderFunction } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/shared/lib/http/api-error';
import { renderRoute } from '@/test/render';
import { RouteErrorBoundary } from './route-error-boundary';

function LoadedPage() {
  return <h1>Loaded</h1>;
}

/** One route whose loader is `loader`, protected by the boundary under test. */
function renderRouteWithLoader(loader: LoaderFunction) {
  return renderRoute('/', {
    routes: [
      {
        path: '/',
        loader,
        Component: LoadedPage,
        ErrorBoundary: RouteErrorBoundary,
        HydrateFallback: () => null,
      },
    ],
  });
}

describe('RouteErrorBoundary', () => {
  beforeEach(() => {
    // The boundary logs unexpected errors: keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the not found page when a loader reports a 404', async () => {
    renderRouteWithLoader(() => {
      throw data(null, { status: 404 });
    });

    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument();
  });

  it('shows a translated message for an API error and retries the loaders', async () => {
    const user = userEvent.setup();
    const loader = vi
      .fn<LoaderFunction>()
      .mockRejectedValueOnce(
        new ApiError({
          status: 503,
          code: 'DATABASE_UNAVAILABLE',
          message: 'Request failed with status 503',
        }),
      )
      .mockResolvedValue(null);
    renderRouteWithLoader(loader);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server ran into a problem. Please try again later.',
    );

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { name: 'Loaded' }),
    ).toBeInTheDocument();
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('shows a generic message for an unexpected error', async () => {
    renderRouteWithLoader(() => {
      throw new Error('boom');
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An unexpected error occurred.',
    );
  });
});
