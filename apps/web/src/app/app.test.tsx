import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './app';

describe('App', () => {
  it('renders the enrollment page (the home redirects to it) with the real providers and router', async () => {
    render(<App />);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Advisor enrollment',
      }),
    ).toBeInTheDocument();
  });
});
