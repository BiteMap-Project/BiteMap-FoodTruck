import { test, expect } from '@playwright/test';
import { auditOrderingPage } from './accessibility.js';

test('cart keeps pickup first, item controls aligned and a single checkout action', async ({ page }) => {
  const cart = { vendorId: 7, vendorName: 'Soup Stop', items: [
    { id: 1, name: 'Lemonade', price: 3, quantity: 1 },
    { id: 2, name: 'Roasted tomato soup with fresh basil and garlic croutons', price: 8.99, quantity: 2 },
  ] };
  await page.addInitScript(value => sessionStorage.setItem('bitemap.customer-cart', JSON.stringify(value)), cart);
  await page.route('**/api/auth/me', route => route.fulfill({ status: 401 }));
  await page.route('**/api/vendors/7/pickup-stop', route => route.fulfill({ json: {
    stopId: 2, venueName: 'CSUN lunch stop', address: '18111 Nordhoff St, Northridge, CA',
    latitude: 34.24, longitude: -118.53, timeZone: 'America/Los_Angeles', acceptanceMinutes: 15,
    startsAt: new Date(Date.now() - 60000).toISOString(), endsAt: new Date(Date.now() + 3600000).toISOString(),
  } }));
  await page.goto('/cart');
  const pickup = page.getByText('CSUN lunch stop');
  const items = page.getByRole('region', { name: 'Your items' });
  const checkout = page.getByRole('region', { name: 'Checkout' });
  const signIn = checkout.getByRole('link', { name: 'Sign in to continue' });
  const quantities = items.getByRole('combobox');
  await expect(pickup).toBeVisible();
  await expect(signIn).toBeVisible();
  await expect(checkout).toContainText('$20.98');
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect((await pickup.boundingBox())!.y).toBeLessThan((await items.boundingBox())!.y);
    const first = (await quantities.first().boundingBox())!;
    const second = (await quantities.last().boundingBox())!;
    expect(first.width).toBe(second.width);
    expect(first.x).toBe(second.x);
    expect(first.height).toBeGreaterThanOrEqual(44);
    expect((await signIn.boundingBox())!.y).toBeGreaterThan(second.y + second.height);
  }
  await auditOrderingPage(page);
  await quantities.first().focus();
  await quantities.first().selectOption('2');
  await expect(page.getByText('4 items', { exact: true })).toBeVisible();
  await expect(checkout).toContainText('$23.98');
  await page.keyboard.press('Tab');
  await expect(items.getByRole('button', { name: 'Remove Lemonade' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(quantities.first()).toBeFocused();
  await expect(checkout).toContainText('$17.98');
  await signIn.click();
  await expect(page).toHaveURL(/\/customer\/login$/);
  expect(await page.evaluate(() => history.state.usr.returnTo)).toBe('/cart');
});
