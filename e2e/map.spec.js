import { test, expect } from '@playwright/test';
import { PLACES } from '../src/data/places';
import { walkingDirectionsUrl } from '../src/lib/session';

test.beforeEach(async ({ page }) => {
  await page.route('https://tiles.openfreemap.org/**', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response });
  });
  await page.goto('/');
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-map-status', 'loaded', { timeout: 45000 });
});

test('laadt de echte kaart met alle plekken en zonder horizontale overflow', async ({ page }) => {
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-place-count', '19');
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await expect(page.locator('.map-attribution')).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.innerWidth);
});

test('gebruikt minimaal 44 pixels voor zichtbare knoppen', async ({ page }) => {
  const heights = await page.locator('button:visible').evaluateAll((buttons) => (
    buttons.map((button) => button.getBoundingClientRect().height)
  ));
  expect(heights.length).toBeGreaterThan(0);
  for (const height of heights) expect(height).toBeGreaterThanOrEqual(44);
});

test('filtert, opent de lijst en toont een wandelroute', async ({ page }) => {
  await page.getByRole('button', { name: 'Maandag 21', exact: true }).click();
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-place-count', '5');
  await page.getByRole('button', { name: 'Alle plekken openen' }).click();
  await expect(page.locator('.place-list-button')).toHaveCount(5);
  await page.getByRole('button', { name: /Hoppenworth & Ploch Nordend/ }).click();
  await expect(page.getByTestId('place-detail')).toBeVisible();
  const place = PLACES.find((item) => item.id === 'hp');
  await expect(page.getByRole('link', { name: 'Route te voet' })).toHaveAttribute('href', walkingDirectionsUrl(place));
});

test('toont de Frankfurter Schule Wandeling met vijf stops, foto en bronlinks', async ({ page }) => {
  await page.getByRole('button', { name: 'Frankfurter Schule Wandeling', exact: true }).click();
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-place-count', '5');
  await page.getByRole('button', { name: 'Alle plekken openen' }).click();
  await expect(page.getByRole('heading', { name: 'Frankfurter Schule Wandeling', exact: true })).toBeVisible();
  await expect(page.locator('.place-list-button')).toHaveCount(5);
  await page.getByRole('button', { name: /IG Farben-Huis/ }).click();
  await expect(page.getByTestId('place-detail')).toBeVisible();
  await expect(page.getByTestId('place-detail')).toContainText('2001');
  await expect(page.getByTestId('place-image')).toBeVisible();
  expect(await page.getByTestId('place-image').evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('link', { name: /Goethe-Universität — gebouw en geschiedenis/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Plek in Google Maps' })).toHaveAttribute('href', /google\.com\/maps\/search/);
  await expect(page.getByRole('link', { name: 'Route te voet' })).toBeVisible();
});

test('herstelt filter, selectie en kaartweergave na een reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Dinsdag 22', exact: true }).click();
  await page.getByRole('button', { name: 'Alle plekken openen' }).click();
  await page.getByRole('button', { name: /Goethe-Huis/ }).click();
  await expect(page.getByTestId('place-detail')).toBeVisible();
  await page.waitForTimeout(800);
  await page.reload();
  await expect(page.getByTestId('app-shell')).toHaveAttribute('data-map-status', 'loaded', { timeout: 45000 });
  await expect(page.getByRole('button', { name: 'Dinsdag 22', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('place-detail')).toContainText('Goethe-Huis');
});

test('toont een eigen locatiemarker na toestemming', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ longitude: 8.6776, latitude: 50.1112 });
  await page.getByRole('button', { name: 'Mijn locatie' }).click();
  await expect(page.getByText('Locatie gevonden.', { exact: true })).toBeVisible();
  await expect(page.locator('.user-location-marker')).toBeVisible();
});
