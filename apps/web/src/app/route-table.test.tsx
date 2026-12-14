import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '@/test/render';

describe('route table', () => {
  it('renders the enrollment page (the home redirects to it) inside the layout', async () => {
    renderRoute('/');

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Advisor enrollment',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Advisor enrollment' }),
    ).toHaveAttribute('aria-current', 'page');
    // The title is set in an effect, which may run after the page is on screen.
    await waitFor(() =>
      expect(document.title).toBe('Advisor enrollment · Belleza Andina'),
    );
  });

  it('shows the not found page for an unknown URL, with a way back home', async () => {
    const user = userEvent.setup();
    renderRoute('/this/does/not/exist');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(document.title).toBe('Page not found · Belleza Andina'),
    );

    await user.click(screen.getByRole('link', { name: 'Go to the home page' }));

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Advisor enrollment',
      }),
    ).toBeInTheDocument();
  });

  it('leaves focus alone on the first page load', async () => {
    renderRoute('/');

    await screen.findByRole('heading', {
      level: 1,
      name: 'Advisor enrollment',
    });

    expect(document.body).toHaveFocus();
  });

  it('moves focus to the heading of the new page after navigating', async () => {
    const user = userEvent.setup();
    renderRoute('/this/does/not/exist');
    await screen.findByRole('heading', { level: 1, name: 'Page not found' });

    await user.click(screen.getByRole('link', { name: 'Go to the home page' }));

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Advisor enrollment',
    });
    await waitFor(() => expect(heading).toHaveFocus());
  });

  it('switches the interface to Spanish and remembers the choice', async () => {
    const user = userEvent.setup();
    renderRoute('/');
    await screen.findByRole('heading', {
      level: 1,
      name: 'Advisor enrollment',
    });

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Language' }),
      'es',
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Inscripción de asesoras',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Principal' }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('es');
    await waitFor(() =>
      expect(document.title).toBe('Inscripción de asesoras · Belleza Andina'),
    );
    expect(localStorage.getItem('i18nextLng')).toBe('es');
  });
});
