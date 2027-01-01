import assert from 'node:assert/strict';
import test from 'node:test';
import { z } from 'zod';

import { apiOrigin, webOrigin } from '../src/api/config.ts';
import { createPublicApi } from '../src/api/client.ts';

const dev = { development: true, platform: 'ios' };
const api = createPublicApi(dev);
const get = (client = api, signal = new AbortController().signal, path = '/api/vendor-stops') =>
  client.get(path, z.object({ items: z.array(z.string()) }), {}, signal);

test('browser handoffs use the simulator in debug only, otherwise an explicit trusted origin', () => {
  assert.equal(webOrigin(dev), 'http://127.0.0.1:5173');
  assert.equal(webOrigin({ ...dev, platform: 'android' }), 'http://127.0.0.1:5173');
  const release = { ...dev, development: false, url: 'https://api.example' };
  assert.equal(webOrigin(release), null);
  assert.equal(webOrigin(release, 'http://localhost:5173'), null);
  assert.equal(webOrigin(release, 'https://web.example/redirect?url=other'), null);
  assert.equal(webOrigin(release, 'https://web.example/'), 'https://web.example');
});

test('simulators default to the host; only development allows local HTTP', () => {
  assert.equal(apiOrigin(dev), 'http://127.0.0.1:8080');
  assert.equal(apiOrigin({ ...dev, platform: 'android' }), 'http://127.0.0.1:8080');
  assert.equal(apiOrigin({ ...dev, url: 'http://10.0.2.2:8080' }), 'http://10.0.2.2:8080');
  assert.equal(apiOrigin({ ...dev, url: 'http://localhost:18180/' }), 'http://localhost:18180');
  assert.equal(apiOrigin({ ...dev, url: 'http://public.example' }), null);
  for (const environment of ['production', 'staging']) {
    const settings = { ...dev, development: false, environment };
    assert.equal(apiOrigin({ ...settings, url: 'https://api.example/' }), 'https://api.example');
    for (const url of [undefined, 'http://localhost:8080', 'https://10.0.2.2', 'https://host:123@api.example',
      'https://api.example/api', 'https://api.example?q=', 'https://api.example#', 'https://api.example:70000']) {
      assert.equal(apiOrigin({ ...settings, url }), null);
    }
  }
});

test('misconfiguration, bad paths and pre-cancelled requests never reach the network', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {});
  for (const environment of ['development', 'unknown', undefined]) {
    await assert.rejects(get(createPublicApi({ ...dev, development: false, environment })), { kind: 'configuration' });
  }
  for (const path of ['https://example.com', '//example.com', '/api/../private']) {
    await assert.rejects(get(api, undefined, path), { kind: 'configuration' });
  }
  await assert.rejects(get(api, AbortSignal.abort()), { kind: 'cancelled' });
  assert.equal(fetch.mock.callCount(), 0);
});

test('HTTP errors expose status and retry time, never the server body or automatic retries', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    new Response('internal error details', { status: 429, headers: { 'Retry-After': '10' } }));
  const now = Date.now();
  await assert.rejects(get(), error => {
    assert.equal(error.kind, 'http');
    assert.equal(error.status, 429);
    assert.ok(error.retryAt >= now + 10000);
    assert.doesNotMatch(error.message, /internal/);
    return true;
  });
  assert.equal(fetch.mock.callCount(), 1);
});

test('separates network failure from non-JSON, malformed JSON and incorrect shapes', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('offline'); });
  await assert.rejects(get(), { kind: 'network' });
  for (const response of [new Response('<html>'), new Response('{', { headers: { 'Content-Type': 'application/json' } }),
    Response.json({ items: 2 })]) {
    fetch.mock.mockImplementation(async () => response);
    await assert.rejects(get(), { kind: 'invalid-response' });
  }
});

test('cancelling a search or hitting a deadline aborts the underlying fetch', async t => {
  t.mock.method(globalThis, 'fetch', (_, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  const controller = new AbortController();
  const pending = get(api, controller.signal);
  controller.abort();
  await assert.rejects(pending, { kind: 'cancelled' });
  await assert.rejects(get(createPublicApi(dev, 5)), { kind: 'timeout' });
});
