import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/*
 * Real browser against the real stack (web + API + database, see playwright.config.ts).
 * Data of the seed (enunciado 4.1) is only read here, never changed: Luz Dary is active and
 * Yuliana cannot re-enter yet. New enrollments use a random document, so the suite can run
 * many times against the same database.
 */

const ACTIVE_CC = '1036654321'; // Luz Dary, A-104233
const NOT_YET_CC = '1001234567'; // Yuliana, withdrawn 2026-17: can re-enter from 2027-02

/** A CC that is almost surely not registered: 10 digits, no leading zero. */
function randomCc(): string {
  return String(1_000_000_000 + Math.floor(Math.random() * 8_999_999_999));
}

async function lookup(page: Page, number: string) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/asesoras\/inscripcion$/);
  await page.getByLabel('Número de documento', { exact: true }).fill(number);
  await page.getByRole('button', { name: 'Consultar' }).click();
}

/** WCAG 2.2 AA scan, including color contrast, which jsdom cannot measure. */
async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
  ).toEqual([]);
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`enrollment (${colorScheme} theme)`, () => {
    test.use({ colorScheme });

    test('lookup screen has no accessibility violations', async ({ page }) => {
      await page.goto('/asesoras/inscripcion');
      await expect(
        page.getByRole('heading', {
          level: 1,
          name: 'Inscripción de asesoras',
        }),
      ).toBeVisible();
      await expectNoA11yViolations(page);
    });

    test('form with validation errors has no accessibility violations', async ({
      page,
    }) => {
      await lookup(page, randomCc());
      await page.getByRole('button', { name: 'Inscribir asesora' }).click();
      await expect(page.getByRole('alert')).toContainText('por corregir');
      await expectNoA11yViolations(page);
    });
  });
}

test('an active advisor gets the reason and cannot be enrolled', async ({
  page,
}) => {
  await lookup(page, ACTIVE_CC);

  const region = page.getByRole('region', {
    name: 'La persona ya está activa',
  });
  await expect(region).toContainText('A-104233');
  await expect(
    page.getByRole('button', { name: 'Inscribir asesora' }),
  ).toHaveCount(0);
  // Only the last four digits of the document come back to the screen.
  await expect(page.locator('body')).not.toContainText(ACTIVE_CC);
  await expectNoA11yViolations(page);
});

test('a withdrawn advisor who cannot re-enter yet sees from which campaign', async ({
  page,
}) => {
  await lookup(page, NOT_YET_CC);

  await expect(
    page.getByRole('region', { name: 'Todavía no puede reingresar' }),
  ).toContainText('2027-02');
  await expect(
    page.getByRole('button', { name: /Registrar reingreso/ }),
  ).toHaveCount(0);
});

test('enrolls a new advisor once and then finds her active', async ({
  page,
}) => {
  const document = randomCc();
  const account = '3101234567';
  await lookup(page, document);

  await page.getByLabel('Nombres', { exact: true }).fill('Ana María');
  await page.getByLabel('Apellidos', { exact: true }).fill('Pérez Soto');
  await page.getByLabel('Fecha de nacimiento').fill('1990-05-10');
  await page.getByLabel('Zona', { exact: true }).selectOption('ANT-07');
  await page.getByLabel('Celular', { exact: true }).fill('3101234567');
  await page.getByLabel('Tipo de cuenta').selectOption('BILLETERA');
  await page.getByLabel('Banco o billetera').selectOption('NEQUI');
  await page.getByLabel('Número de cuenta').fill(account);
  await page.getByRole('button', { name: 'Inscribir asesora' }).click();

  const success = page.getByRole('region', { name: 'Asesora inscrita' });
  await expect(success).toContainText(/A-\d{6}/);
  await expect(success).toContainText('terminada en 4567');
  await expectNoA11yViolations(page);

  // Nothing sensitive in the URL, in the page or in the browser storage.
  expect(page.url()).not.toContain(document);
  await expect(page.locator('body')).not.toContainText(document);
  await expect(page.locator('body')).not.toContainText(account);
  const storage = await page.evaluate(() =>
    JSON.stringify([
      Object.entries(localStorage),
      Object.entries(sessionStorage),
    ]),
  );
  expect(storage).not.toContain(document);
  expect(storage).not.toContain(account);

  // Same person again: she is active now, she does not get a second code.
  await page.getByRole('button', { name: 'Inscribir a otra persona' }).click();
  await page.getByLabel('Número de documento', { exact: true }).fill(document);
  await page.getByRole('button', { name: 'Consultar' }).click();
  await expect(
    page.getByRole('region', { name: 'La persona ya está activa' }),
  ).toBeVisible();
});

test('shows the validation errors of the form next to their fields', async ({
  page,
}) => {
  await lookup(page, randomCc());

  await page.getByLabel('Nombres', { exact: true }).fill('A');
  await page.getByLabel('Fecha de nacimiento').fill('2020-01-01');
  await page.getByRole('button', { name: 'Inscribir asesora' }).click();

  await expect(page.getByLabel('Nombres', { exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );
  await expect(
    page.getByLabel('Fecha de nacimiento'),
  ).toHaveAccessibleDescription('La persona debe tener al menos 18 años hoy.');
});
