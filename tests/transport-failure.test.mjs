// F-1 (issue #1 companion, .agents/ops-cycle10.md §7.2): a transient
// transport failure must NEVER be written to the crawl log, and must never
// become a terminal outcome. The crawl script (ADR-0044/0045) routes every
// transient status (429/202/5xx), a dropped connection, and a timeout
// through transportFailure -> {unwritten} -> the row stays absent, so the
// next run retries it. A genuine 404 (dead root) is a terminal `not-found`,
// never a transport failure.
//
// Zero network (house rule): global fetch is stubbed per case; the crawl
// script is import-guarded (isMain) so importing it runs no crawl. PACE_MS
// is zeroed via setPaceMs so the ~1 req/s pacing does not slow the suite.
// The headless browser is never reached: a transient root escalates to
// headlessRender, which fails to launch chromium (no binary in CI) and
// returns {unavailable} -> the row stays unwritten. That is the designed
// F-1 behaviour, not a mock of the code under test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  transportFailure,
  confirmRow,
  crawlRow,
  setPaceMs,
} from '../scripts/crawl-hospice-shops.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HOSPICES_PATH = join(__dirname, '..', 'data-raw', 'hospices-all.json');

// A transient transport response (the shape fetchText returns on failure).
const transient = (status) => ({ status, text: null });
// A dropped connection (fetch threw) — the shape fetchText returns on catch.
const dropped = null;

test('F-1: transportFailure classifies transient statuses and drops', () => {
  for (const status of [429, 202, 500, 502, 503, 504]) {
    assert.equal(transportFailure(transient(status)), true, `status ${status} must be transient`);
  }
  assert.equal(transportFailure(dropped), true, 'a dropped connection must be transient');
  // Genuine outcomes are NOT transport failures.
  for (const status of [200, 403, 404]) {
    assert.equal(transportFailure({ status, text: '<html></html>' }), false, `status ${status} must not be transient`);
  }
});

test('F-1: a transient root leaves the row unwritten — never not-found', async () => {
  const all = JSON.parse(readFileSync(HOSPICES_PATH, 'utf8'));
  const h = all.find((x) => x.website && !/cqc\.org\.uk/i.test(x.website));
  assert.ok(h, 'need one curated real-domain hospice');
  const original = globalThis.fetch;
  setPaceMs(0);
  try {
    for (const res of [transient(429), transient(500), dropped]) {
      globalThis.fetch = async () => {
        if (res === null) throw new Error('socket hang up');
        return { status: res.status, text: async () => res.text };
      };
      const out = await crawlRow(h, h.website, 'ddg', { runKeys: new Set() });
      assert.equal(out.unwritten, true, `root ${res === null ? 'drop' : res.status} must leave the row unwritten`);
      assert.ok(!out.row, 'an unwritten row must not be returned');
      assert.notEqual(out.row && out.row.outcome, 'not-found', 'a transport failure must never be not-found');
    }
  } finally {
    globalThis.fetch = original;
  }
});

test('F-1: a transient robots fetch in the confirm phase leaves the row unwritten', async () => {
  const all = JSON.parse(readFileSync(HOSPICES_PATH, 'utf8'));
  const h = all.find((x) => x.website && !/cqc\.org\.uk/i.test(x.website));
  const original = globalThis.fetch;
  setPaceMs(0);
  try {
    for (const res of [transient(429), transient(500), dropped]) {
      globalThis.fetch = async () => {
        if (res === null) throw new Error('socket hang up');
        return { status: res.status, text: async () => res.text };
      };
      const out = await confirmRow(h);
      assert.equal(out.unwritten, true, `confirm on status ${res === null ? 'drop' : res.status} must be unwritten`);
      assert.ok(!out.row, 'an unwritten row must not be returned');
    }
  } finally {
    globalThis.fetch = original;
  }
});

test('F-1: a genuine 404 root is terminal not-found, not a transport failure', async () => {
  const all = JSON.parse(readFileSync(HOSPICES_PATH, 'utf8'));
  const h = all.find((x) => x.website && !/cqc\.org\.uk/i.test(x.website));
  const original = globalThis.fetch;
  setPaceMs(0);
  try {
    globalThis.fetch = async () => ({ status: 404, text: async () => '' });
    const out = await crawlRow(h, h.website, 'ddg', { runKeys: new Set() });
    assert.equal(out.unwritten, undefined, 'a 404 root must be written, not unwritten');
    assert.equal(out.row.outcome, 'not-found', 'a 404 root is terminal not-found');
    assert.equal(transportFailure({ status: 404, text: '' }), false, '404 is not a transport failure');
  } finally {
    globalThis.fetch = original;
  }
});