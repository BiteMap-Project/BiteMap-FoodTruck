import { test, expect } from '@playwright/test';
import { auditOrderingPage } from './accessibility.js';

test('guest header keeps Sign in beside a non-empty cart and preserves its return path', async ({ page }) => {
  const cart = { vendorId: 7, vendorName: 'Truck', items: [{ id: 1, name: 'Taco', price: 4, quantity: 12 }] };
  await page.addInitScript(value => sessionStorage.setItem('bitemap.customer-cart', JSON.stringify(value)), cart);
  await page.route('**/api/**', route => route.fulfill({
    status: new URL(route.request().url()).pathname === '/api/auth/me' ? 401 : 200,
    contentType: 'application/json', body: JSON.stringify({ items: [] }),
  }));
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto('/cart');
  const signIn = page.getByRole('link', { name: 'Sign in', exact: true });
  await expect(signIn).toBeVisible();
  const cartBox = await page.locator('.customer-cart-shortcut').boundingBox();
  const signInBox = await signIn.boundingBox();
  const menuBox = await page.getByRole('button', { name: 'Menu', exact: true }).boundingBox();
  expect(Math.abs(cartBox!.y - signInBox!.y)).toBeLessThan(10);
  expect(Math.abs(menuBox!.y - signInBox!.y)).toBeLessThan(10);
  await signIn.click();
  await expect(page).toHaveURL(/\/customer\/login$/);
  expect(await page.evaluate(() => history.state.usr.returnTo)).toBe('/cart');
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('bitemap.customer-cart')!))).toEqual(cart);
});

test('compact tracking keeps one header, responsive progress and keyboard pickup details', async ({ page }) => {
  const account = { id: 1, displayName: 'Layout Customer', email: 'layout@example.test', roles: ['ROLE_CUSTOMER'] };
  const order = { id: 42, vendorId: 7, vendorName: 'Spicy Food', status: 'COMPLETED', total: 8.5,
    createdAt: '2026-12-03T18:00:00Z', estimatedReadyAt: null, cancellationReason: null,
    items: [{ menuItemId: 1, name: 'Taco', quantity: 2, unitPrice: 4.25, lineTotal: 8.5 }] };
  await page.route('**/api/**', route => route.fulfill({ contentType: 'application/json',
    body: JSON.stringify(new URL(route.request().url()).pathname === '/api/auth/me' ? account : order) }));
  await page.goto('/orders/42/confirmation');
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByRole('heading', { name: 'Order #42', exact: true })).toBeVisible();
    await expect(page.locator('.customer-auth-shortcut')).toHaveText('Account');
    await expect(page.locator('.discover-sidebar')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const cart = await page.locator('.customer-cart-shortcut').boundingBox();
    const accountLink = await page.locator('.customer-auth-shortcut').boundingBox();
    const menu = await page.getByRole('button', { name: 'Menu', exact: true }).boundingBox();
    expect(Math.abs(cart!.y - accountLink!.y)).toBeLessThan(10);
    expect(Math.abs(menu!.y - accountLink!.y)).toBeLessThan(10);
  }
  await expect(page.getByRole('button', { name: 'Refresh status' })).toHaveCount(0);
  const details = page.locator('.order-tracking-pickup');
  await expect(details).not.toHaveAttribute('open');
  await details.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(details).toHaveAttribute('open');
  await auditOrderingPage(page);
});
