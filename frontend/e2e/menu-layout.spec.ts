import { test, expect } from '@playwright/test';
import { auditOrderingPage } from './accessibility.js';

test('menu-first layout keeps its summary and mobile cart synchronized', async ({ page }) => {
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/me') return route.fulfill({ status: 401 });
    if (path.endsWith('/pickup-stop')) return route.fulfill({ status: 204 });
    const body = path === '/api/vendors/7'
      ? { id: 7, name: 'Soup Stop', category: 'Soup', location: 'Northridge', menu: [{ id: 31, name: 'Tomato soup', description: 'Roasted tomatoes, basil and cream.', price: 8.5, available: true }] }
      : { items: [], page: 0, totalPages: 0, totalElements: 0, summary: { reviewCount: 0, averageRating: null }, eligible: false, review: null, vendorIds: [] };
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('/trucks/7');
  const summary = page.getByRole('complementary', { name: 'Your pickup order' });
  await expect(summary).toContainText('Your cart is empty.');
  await page.getByRole('button', { name: 'Add to cart: Tomato soup' }).click();
  await page.getByRole('button', { name: 'Increase Tomato soup quantity' }).click();
  await expect(summary.getByLabel('Estimated subtotal')).toHaveText('$17.00');
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (width > 1000) {
      const menuBox = await page.locator('.truck-menu-column').boundingBox();
      const summaryBox = await summary.boundingBox();
      expect(summaryBox!.x).toBeGreaterThanOrEqual(menuBox!.x + menuBox!.width);
    } else {
      const cart = page.locator('.menu-mobile-cart a');
      await expect(cart).toHaveText('View cart · 2 items · $17.00');
      await expect(cart).toBeInViewport();
    }
  }
  await auditOrderingPage(page);
  await page.getByRole('link', { name: 'Pickup location', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Current pickup stop' })).toBeInViewport();
  await expect(summary).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Pick your favorite' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Current pickup stop' })).toBeVisible();
  await page.getByRole('link', { name: 'Reviews', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Customer reviews' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Current pickup stop' })).toHaveCount(0);
  await auditOrderingPage(page);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Current pickup stop' })).toBeVisible();
  await page.getByRole('link', { name: 'Menu', exact: true }).click();
  await expect(summary.getByLabel('Estimated subtotal')).toHaveText('$17.00');
  await page.locator('.menu-mobile-cart a').click();
  await expect(page).toHaveURL(/\/cart$/);
  await page.goBack();
  await page.getByRole('button', { name: 'Remove Tomato soup from cart' }).click();
  await expect(summary).toContainText('Your cart is empty.');
  await expect(page.locator('.menu-mobile-cart')).toHaveCount(0);
});
