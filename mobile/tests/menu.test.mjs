import assert from 'node:assert/strict';
import test from 'node:test';

import { createPublicApi } from '../src/api/client.ts';
import { add, checkCart, confirmPrices, decrease, matches, quote, readCart, removeLine } from '../src/features/menu/cart.ts';
import { itemSchema, loadMenu, loadReviews, money, pickupMessage, routeId, unavailable } from '../src/features/menu/menu.ts';

const api = createPublicApi({ development: true, platform: 'ios' });
const signal = new AbortController().signal;
const dish = { id: 2, name: 'Bowl', description: null, price: 8.99, available: true,
  hasCustomImage: true, imagePreset: 'GENERIC', status: 'ACTIVE' };
const bowl = itemSchema.parse(dish);
const destination = { vendorId: -1, vendorName: 'Spicy Food', stopId: -201, venueName: 'Matador Square' };
const stop = { stopId: -201, venueName: destination.venueName, address: '18111 Nordhoff St',
  latitude: 34.24, longitude: -118.53, startsAt: '2026-10-01T18:00:00Z',
  endsAt: '2026-10-01T22:00:00Z', timeZone: 'America/Los_Angeles' };
const availability = { status: 'OPEN', checkedAt: stop.startsAt, ordersCloseAt: stop.endsAt, stopId: -201 };
const truck = { id: -1, name: destination.vendorName, location: 'CSUN', availability, menu: [dish] };
const load = () => loadMenu(api, -1, signal);

function serve(t, ...replies) {
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    paths.push(url.slice(api.origin.length));
    assert.equal(options.credentials, 'omit');
    const next = replies.shift();
    return next instanceof Response ? next : Response.json(next);
  });
  return paths;
}

test('route IDs allow demo IDs but reject malformed, repeated and unsafe path segments', () => {
  assert.equal(routeId('-201'), -201);
  assert.equal(routeId('1'), 1);
  for (const raw of ['0', '-0', '02', '1/../2', '1.0', '1e5', '9007199254740992', ['2'], undefined]) {
    assert.equal(routeId(raw), undefined);
  }
});

test('public menu prices use cents; current pickup must match the selected stop', async t => {
  const paths = serve(t, truck, stop);
  const menu = await load();
  assert.deepEqual(paths, ['/api/vendors/-1', '/api/vendors/-1/pickup-stop']);
  assert.equal(menu.truck.menu[0].price, 899);
  assert.equal(menu.truck.menu[0].hasCustomImage, true);
  assert.equal(pickupMessage(menu, -201), undefined);
  assert.match(pickupMessage(menu, -202), /isn’t open/);
});

test('closed or past the server cutoff: browse without enabling pickup', async t => {
  const paths = serve(t, { ...truck, availability: { ...availability, status: 'CLOSED' } },
    { ...truck, availability: { ...availability, checkedAt: stop.endsAt } });
  for (let i = 0; i < 2; ++i) assert.match(pickupMessage(await load()), /Not accepting/);
  assert.deepEqual(paths, ['/api/vendors/-1', '/api/vendors/-1']);
});

test('pickup missing, paused or changed mid-request never enables ordering', async t => {
  serve(t, truck, new Response(null, { status: 204 }), truck, new Response(null, { status: 409 }),
    truck, { ...stop, stopId: 31 }, truck, { ...stop, latitude: 91 });
  for (const reason of [/Not accepting/, /paused/, /changed/, /confirm pickup/]) {
    const data = await load();
    assert.equal(data.current, null);
    assert.match(pickupMessage(data), reason);
    assert.equal(data.truck.menu.length, 1);
  }
});

test('respect rate limiting during pickup lookup', async t => {
  serve(t, truck, new Response(null, { status: 429, headers: { 'Retry-After': '60' } }));
  await assert.rejects(load(), error => error.status === 429 && error.retryAt > Date.now());
});

test('reject empty or wrong profile, duplicate items and malformed prices', async t => {
  serve(t, new Response(null, { status: 204 }), { ...truck, id: 42 }, { ...truck, menu: [dish, dish] });
  for (let i = 0; i < 3; ++i) await assert.rejects(load(), { kind: 'invalid-response' });
  for (const price of [-1, 1.001, Infinity, '12.00']) {
    assert.equal(itemSchema.safeParse({ ...dish, price }).success, false);
  }
});

test('reviews request only the selected page and validate stars and page identity', async t => {
  const review = { id: 1, authorName: 'BB', rating: 4, comment: 'Great', updatedAt: stop.endsAt };
  const result = { page: 1, totalPages: 2, summary: { averageRating: 4, reviewCount: 6 }, items: [review] };
  const paths = serve(t, result, { ...result, page: 0 }, { ...result, items: [{ ...review, rating: 6 }] });
  const reviews = () => loadReviews(api, -1, 1, signal);
  assert.equal((await reviews()).items[0].comment, 'Great');
  assert.deepEqual(paths, ['/api/vendors/-1/reviews?page=1']);
  await assert.rejects(reviews(), { kind: 'invalid-response' });
  await assert.rejects(reviews(), { kind: 'invalid-response' });
});

test('sold out and inactive items are blocked, including older servers with no status', () => {
  for (const [status, available, reason] of [
    ['SOLD_OUT', false, 'Sold out'], ['INACTIVE', false, 'Unavailable'],
    [undefined, false, 'Unavailable'], ['ACTIVE', false, 'Unavailable'], ['SOLD_OUT', true, 'Sold out'],
  ]) {
    const item = itemSchema.parse({ ...dish, available, status });
    assert.equal(unavailable(item), reason);
    assert.equal(add(null, destination, item), null);
  }
  assert.equal(unavailable(itemSchema.parse({ ...dish, status: undefined })), undefined);
});

test('restored quantities use live prices, not price snapshots, and remove the last unit', () => {
  const first = add(null, destination, bowl);
  const two = add(first, destination, bowl);
  const cart = readCart(JSON.stringify(add(two, destination, { ...bowl, id: 5, price: 300 })));
  assert.equal(first.items[0].quantity, 1);
  assert.equal('price' in cart.items[0], false);
  assert.equal(cart.items[0].acknowledgedCents, 899);
  const updated = price => ({ id: -1, menu: [{ ...bowl, price }, { ...bowl, id: 5, price: 300 }] });
  assert.equal(money(quote(cart, updated(899)).total), '$20.98');
  assert.equal(money(quote(cart, updated(800)).total), '$19.00');
  assert.deepEqual(decrease(cart, 5), two);
  assert.deepEqual(decrease(two, 2), first);
  assert.equal(decrease(first, 2), null);
});

test('a checkout recheck detects changes up or down, even after quantity edits and a restart', async t => {
  serve(t, truck, stop, { ...truck, menu: [{ ...dish, price: 10.25 }] }, stop, truck, stop);
  const cart = add(null, destination, bowl);
  assert.equal(checkCart(cart, await load()).ready, true);
  const latest = await load();
  const updated = add(cart, destination, latest.truck.menu[0]);
  const restored = readCart(JSON.stringify(updated));
  const result = checkCart(restored, latest);
  assert.equal(result.total, 2050);
  assert.equal(result.ready, false);
  assert.equal(result.lines[0].acknowledgedCents, 899);
  assert.equal(result.lines[0].priceChanged, true);
  assert.equal(checkCart(decrease(restored, bowl.id), latest).ready, false);
  const accepted = confirmPrices(restored, latest.truck);
  assert.equal(checkCart(accepted, latest).ready, true);
  assert.equal(checkCart(accepted, await load()).ready, false);
  assert.equal(checkCart(restored, latest).ready, false);
});

test('pre-upgrade carts require confirmation and cannot override the server estimate', () => {
  const legacy = readCart(JSON.stringify({ ...destination, items: [{ id: 2, name: 'Bowl', price: 0, quantity: 2 }] }));
  const catalog = { id: -1, menu: [bowl] };
  assert.equal(quote(legacy, catalog).total, 1798);
  assert.equal(quote(legacy, catalog).needsUpdate, true);
  assert.equal(quote(confirmPrices(legacy, catalog), catalog).needsUpdate, false);
  for (const bad of [1.1, -1, '10', 10_000_000_000]) {
    assert.throws(() => readCart(JSON.stringify({ ...legacy, items: [{ ...legacy.items[0], acknowledgedCents: bad }] })));
  }
});

test('a sold-out line blocks review and price confirmation until all its units are removed', async t => {
  const second = { ...bowl, id: 3 };
  const cart = add(add(add(null, destination, bowl), destination, second), destination, second);
  serve(t, { ...truck, menu: [{ ...dish, price: 7 }, { ...dish, id: 3, status: 'SOLD_OUT' }] }, stop);
  const menu = await load();
  const result = checkCart(cart, menu);
  assert.equal(result.ready, false);
  assert.equal(result.total, 700);
  assert.equal(result.lines[1].blocked, 'Sold out');
  assert.equal(confirmPrices(cart, menu.truck), cart);
  const remaining = removeLine(cart, 3);
  assert.equal(remaining.items.length, 1);
  assert.equal(checkCart(remaining, menu).ready, false);
  assert.equal(checkCart(confirmPrices(remaining, menu.truck), menu).ready, true);
  assert.equal(removeLine(remaining, 2), null);
});

test('a new stop, a paused pickup or the ordering cutoff blocks an otherwise valid cart', async t => {
  const cart = add(null, destination, bowl);
  const earlier = { ...availability, ordersCloseAt: '2026-10-01T21:45:00Z' };
  serve(t, { ...truck, availability: earlier }, stop,
    { ...truck, availability: { ...availability, stopId: -202 } }, { ...stop, stopId: -202 },
    truck, new Response(null, { status: 409 }), truck, { ...stop, startsAt: '2026-10-01T19:00:00Z' });
  const menu = await load();
  assert.equal(checkCart(cart, menu, menu.deadline - 1).ready, true);
  assert.equal(checkCart(cart, menu, menu.deadline).ready, false);
  assert.equal(checkCart(cart, menu).pickup.address, stop.address);
  for (let i = 0; i < 3; i++) {
    const result = checkCart(cart, await load());
    assert.equal(result.ready, false);
    assert.equal(result.pickup, null);
    assert.ok(result.blocked);
  }
});

test('blocked or removed lines remain visible but do not count toward the estimate', () => {
  const first = add(null, destination, bowl);
  const cart = add(first, destination, { ...bowl, id: 3 });
  for (const [item, reason] of [[{ ...bowl, status: 'SOLD_OUT' }, 'Sold out'],
    [{ ...bowl, status: 'INACTIVE' }, 'Unavailable'], [null, 'No longer offered']]) {
    const profile = { id: -1, menu: [item, { ...bowl, id: 3 }].filter(Boolean) };
    const estimate = quote(cart, profile);
    assert.equal(estimate.total, 899);
    assert.equal(estimate.needsUpdate, true);
    assert.equal(estimate.lines[0].blocked, reason);
    assert.equal(quote(decrease(cart, bowl.id), profile).needsUpdate, false);
  }
});

test('cart cannot mix trucks or stops and respects quantity and line limits', () => {
  let cart = add(null, destination, bowl);
  for (const other of [{ ...destination, vendorId: 3 }, { ...destination, stopId: 3 }]) {
    assert.equal(matches(cart, other.vendorId, other.stopId), false);
    assert.equal(add(cart, other, bowl), cart);
  }
  assert.throws(() => quote(cart, { id: 3, menu: [bowl] }));
  for (let i = 0; i < 11; i++) cart = add(cart, destination, bowl);
  assert.equal(cart.items[0].quantity, 10);
  for (let i = 3; i <= 55; i++) cart = add(cart, destination, { ...bowl, id: i });
  assert.equal(cart.items.length, 50);
  assert.equal(add(cart, destination, { ...bowl, id: 3 }).items[1].quantity, 2);
});

test('bad or duplicate saved lines are never silently restored', () => {
  const cart = add(null, destination, bowl);
  assert.equal(readCart(null), null);
  assert.throws(() => readCart('{broken'));
  for (const items of [[], [...cart.items, ...cart.items], [{ ...cart.items[0], quantity: 11 }]]) {
    assert.throws(() => readCart(JSON.stringify({ ...cart, items })));
  }
});
