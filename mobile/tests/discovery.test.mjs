import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicApi } from '../src/api/client.ts';
import { cardStatus, listStops, miles, pickupStatus, scheduledHours, selectedStop, visibleStops } from '../src/features/discovery/stops.ts';
import { artwork, menuPhoto, readSaved, toggleSaved } from '../src/features/discovery/trucks.ts';

const api = createPublicApi({ development: true, platform: 'ios' });
const evaluatedAt = '2026-12-31T19:30:00.222222456Z';
const availability = { status: 'OPEN', stopId: -1, checkedAt: evaluatedAt, ordersCloseAt: '2026-12-31T21:45:00Z' };
const current = {
  stopId: -1, vendor: { id: -2, name: 'Spicy Food', category: 'Indian', availability },
  venueName: 'CSUN Library Lawn', address: '18111 Nordhoff St', timeZone: 'America/Los_Angeles',
  latitude: 34.24, longitude: -118.5291,
  startsAt: '2026-12-31T19:00:00Z', endsAt: '2026-12-31T22:00:00Z', status: 'scheduled',
};
const next = { ...current, stopId: 2, venueName: 'Sierra Quad',
  startsAt: '2027-01-01T19:00:00Z', endsAt: '2027-01-01T22:00:00Z' };
const response = { items: [current, next], page: 0, size: 20, totalElements: 2, totalPages: 1, evaluatedAt };
const load = (q = '', page = 0) => listStops(api, q, page, new AbortController().signal);

test('search is encoded once and sent to the public endpoint, without credentials or GPS', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ ...response, page: 2, items: [] }));
  const q = 'Café & Grill + 50% #1';
  const page = await load('  ' + q + ' ', 2);
  const [url, options] = fetch.mock.calls[0].arguments;
  const parsed = new URL(url);
  assert.equal(parsed.origin + parsed.pathname, 'http://127.0.0.1:8080/api/vendor-stops');
  assert.deepEqual(Object.fromEntries(parsed.searchParams), { q, page: '2', size: '20' });
  assert.equal(options.credentials, 'omit');
  assert.deepEqual(visibleStops(page, false), { items: [], hasNext: false });
});

test('server order, repeated vendors, server time and stop-specific pickup are preserved', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(response));
  const page = await load();
  const [first, second] = page.items;
  assert.deepEqual(visibleStops(page, false).items.map(item => item.stopId), [-1, 2]);
  assert.deepEqual(visibleStops(page, true).items, [first]);
  assert.equal(pickupStatus(first, page.evaluatedAt), 'Pickup open');
  assert.equal(pickupStatus(second, page.evaluatedAt), 'Upcoming');
  assert.equal(pickupStatus(second, second.startsAt), 'Pickup closed');
  assert.match(scheduledHours(first), /11:00 AM PST.*2:00 PM PST/);
  assert.match(scheduledHours(first, first.startsAt), /today, 11\sAM – 2\sPM PST/);
  assert.match(scheduledHours({ ...first, timeZone: 'Unknown/Zone' }), /UTC/);
  assert.match(scheduledHours({ ...first, endsAt: second.endsAt }), /Dec 31.*Jan 1/);
});

test('a scheduled stop can be closed or closing soon; never infer ordering from its hours', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(response));
  const page = await load();
  const item = page.items[0];
  const status = item.vendor.availability;
  status.status = 'CLOSING_SOON';
  assert.equal(pickupStatus(item, page.evaluatedAt), 'Pickup closes soon');
  status.ordersCloseAt = status.checkedAt;
  assert.equal(pickupStatus(item, page.evaluatedAt), 'Pickup closed');
  status.status = 'CLOSED';
  status.ordersCloseAt = null;
  status.stopId = null;
  assert.equal(pickupStatus(item, page.evaluatedAt), 'Pickup closed');
});

test('pagination stops at the first future schedule for the current-time filter', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...response, totalPages: 2, totalElements: 21 }));
  const page = await load();
  assert.equal(visibleStops(page, false).hasNext, true);
  assert.equal(visibleStops(page, true).hasNext, false);
  assert.equal(visibleStops({ ...page, items: [page.items[0]] }, true).hasNext, true);
});

test('invalid schedules and mismatched pages fail without a partial or fictional list', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(response));
  for (const fields of [{ stopId: 1.5 }, { status: 'cancelled' }, { startsAt: 'invalid' },
    { latitude: 91 }, { longitude: -181 }, { latitude: '34' }, { longitude: null },
    { endsAt: current.startsAt }, { address: ' ' }, { vendor: { ...current.vendor, availability: null } }]) {
    fetch.mock.mockImplementation(async () => Response.json({ ...response, items: [{ ...current, ...fields }] }));
    await assert.rejects(load(), { kind: 'invalid-response' });
  }
  for (const fields of [{ page: 1 }, { items: [current, current] }]) {
    fetch.mock.mockImplementation(async () => Response.json({ ...response, ...fields }));
    await assert.rejects(load(), { kind: 'invalid-response' });
  }
});

test('map chooses an open stop but honors an explicit selection of the same truck elsewhere', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json(response));
  const { items: [open, later], evaluatedAt } = await load();
  const items = [later, open];
  assert.equal(selectedStop(items, null, evaluatedAt), open);
  assert.equal(selectedStop(items, later.stopId, evaluatedAt), later);
  assert.equal(selectedStop(items, 36, evaluatedAt), open);
  assert.equal(selectedStop([], null, evaluatedAt), undefined);
  assert.equal(cardStatus(later, evaluatedAt), 'Upcoming');
  assert.equal(cardStatus(open, evaluatedAt), 'Open until 1:45 PM');
  open.vendor.availability.ordersCloseAt = open.endsAt;
  assert.equal(cardStatus(open, evaluatedAt), 'Open until 2 PM');
  assert.equal(cardStatus(open, open.endsAt), 'Pickup closed');
  assert.equal(cardStatus({ ...open, timeZone: 'Invalid/Zone' }, evaluatedAt), 'Pickup open');
});

test('straight-line distances use miles and round only for display', () => {
  assert.equal(miles(current, current), '<0.1 mi');
  assert.equal(miles(current, { ...current, latitude: 34.243 }), '0.2 mi');
});

test('saved trucks contain only public IDs and names and toggle across stops', () => {
  assert.deepEqual(readSaved(null), []);
  const saved = toggleSaved([], current.vendor);
  assert.deepEqual(readSaved(JSON.stringify(saved)), [{ id: -2, name: 'Spicy Food' }]);
  assert.deepEqual(toggleSaved(saved, next.vendor), []);
  assert.throws(() => readSaved('[{"id":"-2"}]'));
});

test('photo URLs use the configured origin and an available item from the selected truck only', async t => {
  const menu = [
    { id: 1, available: false, hasCustomImage: true },
    { id: 2, available: true, hasCustomImage: false },
    { id: 3, available: true, hasCustomImage: true },
  ];
  t.mock.method(globalThis, 'fetch', async () => Response.json({ id: -2, menu }));
  const { signal } = new AbortController();
  assert.equal(await menuPhoto(api, -2, signal), 'http://127.0.0.1:8080/api/vendors/-2/menu-items/3/image');
  assert.equal(await menuPhoto(api, 4, signal), undefined);
  menu.pop();
  assert.equal(await menuPhoto(api, -2, signal), undefined);
  assert.equal(artwork('Food', 'Soup Stop'), 'soup');
  assert.equal(artwork('Coffee', 'Cafe'), 'coffee');
  assert.equal(artwork('Italian', 'Pasta'), undefined);
});
