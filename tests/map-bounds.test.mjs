// User-reported map bug: "the initial map loads in the middle of the sea,
// then searches don't zoom the map to the correct area." Root cause: the
// per-nation viewports were hardcoded guesses (NATION_BOUNDS in MapView.tsx)
// and shop search results framed the hospice, not the shop. The fix derives
// bounds from the shipped data (src/lib/mapBounds.ts). This suite pins the
// derivation against the REAL datasets in public/data/ — if the data or the
// derivation regresses, `npm test` fails, not the user.
//
// `.mjs` importing `.ts` is the existing convention (tests/postcodes.test.mjs,
// tests/handler.test.mjs). Zero network: pure functions over local JSON.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { nationBounds, selectionBounds, shopBounds } from '../src/lib/mapBounds.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const readData = (name) =>
  JSON.parse(readFileSync(join(__dirname, '..', 'public', 'data', name), 'utf8'));

const hospices = readData('hospices.json');
const catchments = readData('catchments.json');
const shops = readData('shops.json');

// Rough UK mainland box — anything the derivation returns must sit inside it.
const UK = { minLat: 49.0, maxLat: 61.9, minLon: -11.0, maxLon: 2.5 };

function assertInsideUk(b, msg) {
  assert.ok(b, msg + ': bounds must exist');
  assert.ok(b.sw[0] >= UK.minLat && b.ne[0] <= UK.maxLat, msg + ': lat inside UK');
  assert.ok(b.sw[1] >= UK.minLon && b.ne[1] <= UK.maxLon, msg + ': lon inside UK');
  assert.ok(b.sw[0] <= b.ne[0] && b.sw[1] <= b.ne[1], msg + ': sw <= ne');
}

test('nationBounds("all") frames the real data extent, inside the UK', () => {
  const b = nationBounds('all', hospices, catchments);
  assertInsideUk(b, 'all');
  // The catchment tessellation spans the dataset; bounds must cover every
  // point that went into them (derived, not guessed).
  for (const c of catchments) {
    for (const ring of c.polygons ?? []) {
      for (const p of ring) {
        assert.ok(p.lat >= b.sw[0] && p.lat <= b.ne[0], 'lat covered: ' + c.hospiceId);
        assert.ok(p.lon >= b.sw[1] && p.lon <= b.ne[1], 'lon covered: ' + c.hospiceId);
      }
    }
  }
});

test('nationBounds per nation stays inside the UK and covers that nation', () => {
  for (const nation of ['en', 'sc', 'wales', 'ni']) {
    const b = nationBounds(nation, hospices, catchments);
    assertInsideUk(b, nation);
    const subset = catchments.filter((c) => c.nation === nation);
    assert.ok(subset.length > 0, nation + ': has catchments');
    for (const c of subset) {
      for (const ring of c.polygons ?? []) {
        for (const p of ring) {
          assert.ok(p.lat >= b.sw[0] && p.lat <= b.ne[0], nation + ' lat covered');
          assert.ok(p.lon >= b.sw[1] && p.lon <= b.ne[1], nation + ' lon covered');
        }
      }
    }
  }
});

test('nationBounds falls back to the UK extent when data has no coordinates', () => {
  const b = nationBounds('all', [], []);
  assertInsideUk(b, 'fallback');
  assert.deepEqual(b.sw, [49.5, -9.5]);
  assert.deepEqual(b.ne, [61.5, 2.0]);
});

test('selectionBounds frames the catchment polygon when one exists', () => {
  const c = catchments.find((x) => x.polygons?.length);
  const b = selectionBounds(c.hospiceId, catchments, hospices);
  assertInsideUk(b, c.hospiceId);
  for (const ring of c.polygons) {
    for (const p of ring) {
      assert.ok(p.lat >= b.sw[0] && p.lat <= b.ne[0]);
      assert.ok(p.lon >= b.sw[1] && p.lon <= b.ne[1]);
    }
  }
});

test('selectionBounds falls back to the hospice point, then null', () => {
  const h = hospices.find((x) => x.lat != null && !catchments.some((c) => c.hospiceId === x.id));
  if (h) {
    const b = selectionBounds(h.id, catchments, hospices);
    assert.deepEqual(b, { sw: [h.lat, h.lon], ne: [h.lat, h.lon] });
  }
  assert.equal(selectionBounds(null, catchments, hospices), null);
  assert.equal(selectionBounds('no-such-id', catchments, hospices), null);
});

test('shopBounds frames the shop point, not the hospice', () => {
  const s = shops[0];
  const b = shopBounds(s.id, shops);
  assert.deepEqual(b, { sw: [s.lat, s.lon], ne: [s.lat, s.lon] });
  // The whole point of the fix: the shop frame differs from the hospice
  // frame whenever they are not co-located.
  const hb = selectionBounds(s.hospiceId, catchments, hospices);
  if (hb) {
    const samePoint = hb.sw[0] === b.sw[0] && hb.sw[1] === b.sw[1];
    const distinct = s.lat !== hospices.find((h) => h.id === s.hospiceId)?.lat;
    if (distinct) assert.ok(!samePoint, 'shop frame must differ from hospice frame');
  }
  assert.equal(shopBounds(null, shops), null);
  assert.equal(shopBounds('no-such-shop', shops), null);
});

test('every shipped shop has usable coordinates inside the UK', () => {
  for (const s of shops) {
    assert.ok(Number.isFinite(s.lat) && Number.isFinite(s.lon), s.id + ': finite coords');
    assert.ok(s.lat >= UK.minLat && s.lat <= UK.maxLat, s.id + ': lat in UK');
    assert.ok(s.lon >= UK.minLon && s.lon <= UK.maxLon, s.id + ': lon in UK');
  }
});