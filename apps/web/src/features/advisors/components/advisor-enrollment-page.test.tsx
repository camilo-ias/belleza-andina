import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiFailure, apiPath } from '@/test/msw/api';
import { server } from '@/test/msw/server';
import { renderRoute } from '@/test/render';

const PATH = '/asesoras/inscripcion';

const RETIRADA = {
  estado: 'RETIRADA',
  codigo: 'A-098112',
  nombres: 'Gloria Inés',
  apellidos: 'Arango Mesa',
  zona: 'ANT-03',
  celularTerminacion: '7781',
  correo: null,
  cuenta: { banco: 'BANCOLOMBIA', tipo: 'AHORROS', terminacion: '4410' },
  campanaRetiro: '2026-16',
  puedeReingresar: true,
  campanaPosibleReingreso: '2027-01',
};

function mockLookup(body: Record<string, unknown>) {
  server.use(
    http.post(apiPath('/asesoras/consultas'), () => HttpResponse.json(body)),
  );
}

async function lookup(
  user: ReturnType<typeof userEvent.setup>,
  number: string,
) {
  await user.type(
    await screen.findByRole('textbox', { name: 'Document number' }),
    number,
  );
  await user.click(screen.getByRole('button', { name: 'Look up' }));
}

describe('advisor enrollment page', () => {
  it('checks the document before calling the API', async () => {
    const user = userEvent.setup();
    renderRoute(PATH);

    await lookup(user, '012345');

    const input = screen.getByRole('textbox', { name: 'Document number' });
    expect(await screen.findByText(/must have 6 to 10 digits/)).toBeVisible();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows the reason and no form for an active advisor', async () => {
    const user = userEvent.setup();
    mockLookup({ estado: 'ACTIVA', codigo: 'A-104233', nombres: 'Luz Dary' });
    renderRoute(PATH);

    await lookup(user, '1036654321');

    expect(
      await screen.findByRole('region', {
        name: 'This person is already active',
      }),
    ).toHaveFocus();
    expect(screen.getByText(/code A-104233/)).toBeVisible();
    // The full document is not echoed back, only its last four digits.
    expect(screen.getByText(/ending in 4321/)).toBeVisible();
    expect(screen.queryByText('1036654321')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enroll advisor' })).toBeNull();
  });

  it('explains when a withdrawn advisor cannot re-enter yet', async () => {
    const user = userEvent.setup();
    mockLookup({
      ...RETIRADA,
      puedeReingresar: false,
      campanaPosibleReingreso: '2027-02',
    });
    renderRoute(PATH);

    await lookup(user, '1001234567');

    expect(await screen.findByText(/from campaign 2027-02/)).toBeVisible();
    expect(screen.queryByRole('form')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Register re-entry/ }),
    ).toBeNull();
  });

  it('enrolls a new advisor and shows the assigned code', async () => {
    const user = userEvent.setup();
    let sent: Record<string, unknown> = {};
    mockLookup({ estado: 'NO_REGISTRADA' });
    server.use(
      http.post(apiPath('/asesoras'), async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            codigo: 'A-121892',
            estado: 'ACTIVA',
            reingreso: false,
            campanaIngreso: '2027-01',
            cuenta: { banco: 'NEQUI', tipo: 'BILLETERA', terminacion: '7890' },
          },
          { status: 201 },
        );
      }),
    );
    renderRoute(PATH);
    await lookup(user, '1017234471');

    await user.type(await screen.findByLabelText('First names'), 'Ana María');
    await user.type(screen.getByLabelText('Last names'), 'Pérez Soto');
    await user.type(screen.getByLabelText('Date of birth'), '1990-05-10');
    await user.selectOptions(screen.getByLabelText('Zone'), 'ANT-07');
    await user.type(screen.getByLabelText('Mobile phone'), '3101234567');
    await user.selectOptions(
      screen.getByLabelText('Account type'),
      'BILLETERA',
    );
    await user.selectOptions(screen.getByLabelText('Bank or wallet'), 'NEQUI');
    await user.type(screen.getByLabelText('Account number'), '3101234567');
    await user.click(screen.getByRole('button', { name: 'Enroll advisor' }));

    expect(await screen.findByText('A-121892')).toBeVisible();
    expect(sent).toMatchObject({
      tipoDocumento: 'CC',
      numeroDocumento: '1017234471',
      nombres: 'Ana María',
      fechaNacimiento: '1990-05-10',
      cuenta: { tipo: 'BILLETERA', banco: 'NEQUI', numero: '3101234567' },
    });
    expect(sent).not.toHaveProperty('correo');
    // Only the last four digits of the account are shown.
    expect(screen.getByText('NEQUI BILLETERA ending in 7890')).toBeVisible();

    // Starting over leaves no trace of the document on screen.
    await user.click(
      screen.getByRole('button', { name: 'Enroll another person' }),
    );
    expect(
      screen.getByRole('textbox', { name: 'Document number' }),
    ).toHaveValue('');
  });

  it('pre-fills a returning advisor and keeps the registered phone and account', async () => {
    const user = userEvent.setup();
    let sent: Record<string, unknown> = {};
    mockLookup(RETIRADA);
    server.use(
      http.post(apiPath('/asesoras'), async ({ request }) => {
        sent = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          {
            codigo: 'A-098112',
            estado: 'ACTIVA',
            reingreso: true,
            campanaIngreso: '2017-11',
            cuenta: {
              banco: 'BANCOLOMBIA',
              tipo: 'AHORROS',
              terminacion: '4410',
            },
          },
          { status: 201 },
        );
      }),
    );
    renderRoute(PATH);
    await lookup(user, '43512987');

    expect(await screen.findByLabelText('First names')).toHaveValue(
      'Gloria Inés',
    );
    expect(screen.getByLabelText('Last names')).toHaveValue('Arango Mesa');
    expect(screen.getByLabelText('Zone')).toHaveValue('ANT-03');
    expect(screen.queryByLabelText('Date of birth')).toBeNull();
    expect(screen.getByText(/ending in 7781/)).toBeVisible();
    expect(screen.getByText(/ending in 4410/)).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Register re-entry' }));

    expect(await screen.findByText('Re-entry registered')).toBeVisible();
    expect(sent).toEqual({
      tipoDocumento: 'CC',
      numeroDocumento: '43512987',
      nombres: 'Gloria Inés',
      apellidos: 'Arango Mesa',
      zona: 'ANT-03',
    });
  });

  it('announces every invalid field and ties each error to its control', async () => {
    const user = userEvent.setup();
    mockLookup({ estado: 'NO_REGISTRADA' });
    renderRoute(PATH);
    await lookup(user, '1017234471');

    await user.click(
      await screen.findByRole('button', { name: 'Enroll advisor' }),
    );

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(/fields need fixing/)).toBeVisible();
    const first = screen.getByLabelText('First names');
    expect(first).toHaveAttribute('aria-invalid', 'true');
    expect(first).toHaveAccessibleDescription('This field is required.');
  });

  it('rejects an underage birth date in the form', async () => {
    const user = userEvent.setup();
    mockLookup({ estado: 'NO_REGISTRADA' });
    renderRoute(PATH);
    await lookup(user, '1017234471');

    await user.type(
      await screen.findByLabelText('Date of birth'),
      '2020-01-01',
    );
    await user.click(screen.getByRole('button', { name: 'Enroll advisor' }));

    expect(screen.getByLabelText('Date of birth')).toHaveAccessibleDescription(
      'The person must be at least 18 today.',
    );
  });

  it('shows the 422 messages of the API next to their fields', async () => {
    const user = userEvent.setup();
    mockLookup(RETIRADA);
    server.use(
      http.post(apiPath('/asesoras'), () =>
        HttpResponse.json(
          {
            errores: [
              {
                campo: 'cuenta.numero',
                mensaje: 'Número de cuenta no válido.',
              },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    renderRoute(PATH);
    await lookup(user, '43512987');
    await screen.findByLabelText('First names');

    await user.click(screen.getByRole('button', { name: 'Register re-entry' }));

    expect(
      await screen.findByLabelText('Account number'),
    ).toHaveAccessibleDescription(/Número de cuenta no válido\./);
    expect(screen.getByLabelText('Account number')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('tells the leader not to retry when the answer never arrives', async () => {
    const user = userEvent.setup();
    let calls = 0;
    mockLookup({ estado: 'NO_REGISTRADA' });
    server.use(
      http.post(apiPath('/asesoras'), () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );
    renderRoute(PATH);
    await lookup(user, '1017234471');
    await user.type(await screen.findByLabelText('First names'), 'Ana');
    await user.type(screen.getByLabelText('Last names'), 'Pérez');
    await user.type(screen.getByLabelText('Date of birth'), '1990-05-10');
    await user.selectOptions(screen.getByLabelText('Zone'), 'ANT-07');
    await user.type(screen.getByLabelText('Mobile phone'), '3101234567');
    await user.selectOptions(
      screen.getByLabelText('Account type'),
      'BILLETERA',
    );
    await user.selectOptions(screen.getByLabelText('Bank or wallet'), 'NEQUI');
    await user.type(screen.getByLabelText('Account number'), '3101234567');

    await user.click(screen.getByRole('button', { name: 'Enroll advisor' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Do not repeat it/,
    );
    expect(calls).toBe(1); // no automatic retry
  });

  it('shows the conflict when the person became active meanwhile', async () => {
    const user = userEvent.setup();
    mockLookup(RETIRADA);
    server.use(
      http.post(apiPath('/asesoras'), () =>
        apiFailure(409, { code: 'ADVISOR_ALREADY_ACTIVE', message: 'x' }),
      ),
    );
    renderRoute(PATH);
    await lookup(user, '43512987');
    await screen.findByLabelText('First names');

    await user.click(screen.getByRole('button', { name: 'Register re-entry' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /already active/,
    );
  });

  it('keeps document and account out of the URL and browser storage', async () => {
    const user = userEvent.setup();
    mockLookup({ estado: 'NO_REGISTRADA' });
    const { router } = renderRoute(PATH);
    await lookup(user, '1017234471');
    await user.type(
      await screen.findByLabelText('Account number'),
      '3101234567',
    );

    expect(router.state.location.search).toBe('');
    expect(JSON.stringify(router.state.location)).not.toContain('1017234471');
    expect(
      JSON.stringify([
        Object.entries(localStorage),
        Object.entries(sessionStorage),
      ]),
    ).not.toMatch(/1017234471|3101234567/);
  });

  it.each([
    ['the lookup', async () => undefined],
    [
      'the new advisor form',
      async (user: ReturnType<typeof userEvent.setup>) => {
        mockLookup({ estado: 'NO_REGISTRADA' });
        await lookup(user, '1017234471');
        await screen.findByLabelText('First names');
      },
    ],
    [
      'the validation errors',
      async (user: ReturnType<typeof userEvent.setup>) => {
        mockLookup({ estado: 'NO_REGISTRADA' });
        await lookup(user, '1017234471');
        await user.click(
          await screen.findByRole('button', { name: 'Enroll advisor' }),
        );
        await screen.findByRole('alert');
      },
    ],
  ])(
    'has no automatic accessibility violations in %s',
    async (_name, arrange) => {
      const user = userEvent.setup();
      const { container } = renderRoute(PATH);
      await screen.findByRole('heading', { level: 1 });
      await arrange(user);

      const results = await axe.run(container, {
        runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
        // jsdom does not compute layout or colors.
        rules: { 'color-contrast': { enabled: false } },
      });
      expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
    },
  );
});
