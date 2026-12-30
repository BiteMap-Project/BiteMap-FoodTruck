import assert from 'node:assert/strict';
import test from 'node:test';
import { filterStops, sampleStops } from '../src/features/discovery/stops.ts';

test('empty search preserves schedule order', () => {
  assert.deepEqual(filterStops(sampleStops, ' ', false), sampleStops);
});

test('search matches truck, cuisine, or stop without requiring GPS', () => {
  for (const query of [' spiCY ', 'indian', 'Library lawn']) {
    assert.deepEqual(filterStops(sampleStops, query, false).map(stop => stop.name), ['Spicy Food']);
  }
});

test('serving filter and search apply together and can be reset', () => {
  assert.deepEqual(filterStops(sampleStops, 'soup', true), []);
  assert.equal(filterStops(sampleStops, 'soup', false).length, 1);
  assert.equal(filterStops(sampleStops, '', true).length, 2);
  assert.deepEqual(filterStops(sampleStops, 'unknown', false), []);
});
