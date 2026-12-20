import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('tab navigation and hash routing stay in sync', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Countries' }).first().click();
  await expect(page).toHaveURL(/#\/countries\//);

  await page.getByRole('button', { name: 'Map' }).first().click();
  await expect(page).toHaveURL(/#\/map/);

  await page.getByRole('button', { name: 'Radar' }).first().click();
  await expect(page).toHaveURL(/#\/radar/);
});

test('a shared dossier deep link opens the right section', async ({ page }) => {
  await page.goto('/#/countries/usa/Navy');
  await expect(page.getByRole('tab', { name: /Navy/i })).toHaveAttribute(
    'aria-selected',
    'true'
  );
});

test('theme choice persists across reloads', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = await html.getAttribute('class');
  await page.getByRole('button', { name: /light and dark/i }).click();
  const after = await html.getAttribute('class');
  expect(after).not.toBe(before);

  await page.reload();
  await expect(html).toHaveAttribute('class', after ?? '');
});

test('the command palette searches and navigates', async ({ page }) => {
  await page.goto('/');
  // Let the app hydrate (and register the shortcut) before pressing keys.
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Control+K');
  const dialog = page.getByRole('dialog', { name: /command palette/i });
  await expect(dialog).toBeVisible();

  await dialog.getByRole('textbox', { name: /search/i }).fill('Morocco');
  await dialog
    .getByRole('option', { name: /Morocco/ })
    .first()
    .click();
  await expect(page).toHaveURL(/#\/countries\/mar/);
});

test('the radar has no critical accessibility violations', async ({ page }) => {
  await page.goto('/');
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();
  // Color-contrast is tracked separately (it is "serious", not "critical").
  const critical = results.violations.filter(
    (violation) => violation.impact === 'critical'
  );
  expect(critical).toEqual([]);
});
