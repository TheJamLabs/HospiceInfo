// W3/G-05 — the count literals that appear in operator docs must equal the
// counts derived from the committed data, or the docs are stale.
//
// The house rule (house-rules.md §1, data/README.md §1) is that counts are
// derived, never hand-maintained. This test is the doc-side half of that rule:
// the tests that derive counts from data-raw/ (crawl-log, shop-entry-shape)
// prove the data is self-consistent; this test proves the operator-facing
// prose agrees with the same derivation.
//
// Scope is deliberately narrow — only the literals that are *currently*
// derived in the docs, so a data landing that changes a count fails here
// until the doc line is refreshed in the same commit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const hospices = JSON.parse(read('public/data/hospices.json'));
const shops = JSON.parse(read('public/data/shops.json'));
const practices = JSON.parse(read('public/data/practices.json'));
const crawlLog = JSON.parse(read('data-raw/shop-crawl-log.json'));

const nationCount = (list) => {
  const out = {};
  for (const row of list) out[row.nation] = (out[row.nation] || 0) + 1;
  return out;
};
const byNation = nationCount(hospices);
const unassigned = practices.filter((p) => p.hospiceId === null).length;
const outside = shops.filter((s) => s.outsideCatchment).length;
const seam = hospices.length - crawlLog.entries.length;

const MAINTENANCE = read('docs/MAINTENANCE.md');
const DATA_README = read('data/README.md');

test('MAINTENANCE.md: the snapshot line matches the committed data', () => {
  // The snapshot line wraps across lines, so compare on whitespace-normalised
  // text rather than a literal newline.
  const flat = MAINTENANCE.replace(/\s+/g, ' ');
  const expected =
    `${hospices.length} hospices (en ${byNation.en}, sc ${byNation.sc}, ` +
    `ni ${byNation.ni}, wales ${byNation.wales}), ${shops.length} shops, ` +
    `${practices.length.toLocaleString('en-GB')} practices`;
  assert.ok(
    flat.includes(expected),
    `MAINTENANCE.md snapshot line is stale — expected "${expected}"`
  );
});

test('MAINTENANCE.md: sanity-check counts match the committed data', () => {
  assert.ok(
    MAINTENANCE.includes(`hospices: ${hospices.length} (unplaced: 0)`),
    'MAINTENANCE.md sanity-check hospice count is stale'
  );
  assert.ok(
    MAINTENANCE.includes(`unassigned: ${unassigned}`),
    'MAINTENANCE.md sanity-check unassigned-practice count is stale'
  );
  assert.ok(
    MAINTENANCE.includes(`shops: ${shops.length}, unresolved ids: 0`),
    'MAINTENANCE.md sanity-check shop count is stale'
  );
});

test('MAINTENANCE.md: no stale shop-count literal remains', () => {
  // The 2026-12-04 doc-drift fix replaced "138 shops" with the derived 140.
  // Guard against the stale literal coming back.
  assert.ok(
    !/138\s+(charity\s+)?shops/i.test(MAINTENANCE),
    'MAINTENANCE.md still carries the stale "138 shops" literal'
  );
});

test('data/README.md: the Cycle 10 state line matches the committed data', () => {
  assert.ok(
    DATA_README.includes(`**Cycle 10 state (2026-11-17):** ${shops.length} charity shops`),
    'data/README.md Cycle 10 state line is stale'
  );
  assert.ok(
    DATA_README.includes(`${outside} of the ${shops.length} shops sit outside their own`),
    'data/README.md outside-catchment count is stale'
  );
});

test('data/README.md: the crawl seam is stated as rows-written of rows-in-scope', () => {
  assert.ok(
    DATA_README.includes(
      `${crawlLog.entries.length} of the ${hospices.length} pool rows`
    ),
    'data/README.md crawl-log row count is stale'
  );
  assert.ok(
    DATA_README.includes(`the last ${seam} are`),
    'data/README.md seam size is stale'
  );
});

test('the crawl seam is a documented gap, not a hidden one', () => {
  // W1/G-01: the 4-row gap between the hospice register and the crawl log is
  // the un-resumed Cycle 10 crawl. It must stay visible: this asserts the gap
  // is non-zero today AND that both docs name it, so neither side can drift
  // into silence.
  assert.ok(seam > 0, 'the crawl seam closed — remove the seam-visibility notes');
  assert.ok(
    DATA_README.includes('unwritten by design'),
    'data/README.md no longer describes the unwritten rows'
  );
  assert.ok(
    MAINTENANCE.includes('crawl-hospice-shops.mjs confirm'),
    'MAINTENANCE.md no longer names the resume command'
  );
});