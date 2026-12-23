import { test, expect } from '@playwright/test';
import { PLACES } from '../src/data/places';
import { walkingDirectionsUrl } from '../src/lib/session';

async function mockOverpass(page, elements) {
  const queries = [];
  await page.route('https://overpass-api.de/api/interpreter', async (route) => {
    queries.push(new URLSearchParams(route.request().postData() || '').get('data'));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ elements }),
    });
  });
  return queries;
}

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

test('toont een eigen locatiemarker en activeert pas daarna de zoekknoppen', async ({ page, context }) => {
  const foodButton = page.getByRole('button', { name: '5 vegetarische opties' });
  const burgerButton = page.getByRole('button', { name: 'Dichtstbijzijnde Burger King' });
  await expect(foodButton).toBeDisabled();
  await expect(burgerButton).toBeDisabled();
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ longitude: 8.6776, latitude: 50.1112 });
  await page.getByRole('button', { name: 'Mijn locatie' }).click();
  await expect(page.getByText('Locatie gevonden.', { exact: true })).toBeVisible();
  await expect(page.locator('.user-location-marker')).toBeVisible();
  await expect(foodButton).toBeEnabled();
  await expect(burgerButton).toBeEnabled();
});

test('zoekt vijf vegetarische opties vanaf de ververste locatie en toont markers', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ longitude: 8.6776, latitude: 50.1112 });
  const elements = Array.from({ length: 6 }, (_, index) => ({
    type: 'node',
    id: index + 1,
    lon: 8.68 + index * 0.001,
    lat: 50.12,
    tags: {
      name: `Vegetarisch ${index + 1}`,
      amenity: 'restaurant',
      'diet:vegetarian': 'yes',
      price_range: 'moderate',
    },
  }));
  const queries = await mockOverpass(page, elements);
  await page.getByRole('button', { name: 'Mijn locatie' }).click();
  await expect(page.getByText('Locatie gevonden.', { exact: true })).toBeVisible();
  await context.setGeolocation({ longitude: 8.68, latitude: 50.12 });
  await page.getByRole('button', { name: '5 vegetarische opties' }).click();
  await expect(page.getByTestId('nearby-result')).toHaveCount(5);
  await expect(page.locator('.nearby-marker-food')).toHaveCount(5);
  await expect(page.getByText('Vegetarisch 1', { exact: true })).toBeVisible();
  expect(queries[0]).toContain('around:1500,50.12,8.68');
  await page.getByRole('button', { name: 'Op kaart' }).first().click();
  await expect(page.getByTestId('nearby-results')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Zoekresultaten openen' })).toBeVisible();
  await expect(page.locator('.nearby-marker-food')).toHaveCount(5);
});

test('zoekt met de aparte knop de dichtstbijzijnde Burger King', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ longitude: 8.6776, latitude: 50.1112 });
  const queries = await mockOverpass(page, [
    {
      type: 'node',
      id: 1,
      lon: 8.72,
      lat: 50.13,
      tags: { name: 'Burger King ver', amenity: 'fast_food', brand: 'Burger King' },
    },
    {
      type: 'node',
      id: 2,
      lon: 8.681,
      lat: 50.1125,
      tags: { name: 'Burger King Dichtbij', amenity: 'fast_food', brand: 'Burger King' },
    },
  ]);
  await page.getByRole('button', { name: 'Mijn locatie' }).click();
  await expect(page.getByText('Locatie gevonden.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Dichtstbijzijnde Burger King' }).click();
  await expect(page.getByTestId('nearby-result')).toHaveCount(1);
  await expect(page.getByText('Burger King Dichtbij', { exact: true })).toBeVisible();
  await expect(page.locator('.nearby-marker-burger')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Route te voet' })).toHaveAttribute(
    'href',
    walkingDirectionsUrl({ coordinates: [8.681, 50.1125] }),
  );
  expect(queries[0]).toContain('around:3000,50.1112,8.6776');
});
