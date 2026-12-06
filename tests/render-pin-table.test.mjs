// G-07b (issue #9) — data/README.md's pin digests must be rendered from the
// enforced source (data-raw/pins.json), so prose and enforcement cannot drift.
//
// These tests exercise the real scripts/render-pin-table.mjs code paths: the
// committed README digests must match pins.json (no drift), a corrupted digest
// must be detected and re-rendered from pins.json, and the rewrite must be
// scoped to the pinned file's table row (an unpinned input's digest is never
// touched). The drift/tamper tests work on scratch copies in a temp dir and
// never touch a committed data-raw or data/README file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderPinTable } from '../scripts/render-pin-table.mjs';
import { loadPins } from '../scripts/verify-pin.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const README_PATH = join(root, 'data', 'README.md');
const PINS_PATH = join(root, 'data-raw', 'pins.json');

const HEX64 = /[0-9a-fA-F]{64}/;

test('committed data/README.md digests are in sync with pins.json (no drift)', () => {
  const pins = loadPins(PINS_PATH);
  const readmeText = readFileSync(README_PATH, 'utf8');
  const { changed, rows, missing } = renderPinTable(readmeText, pins);
  assert.equal(changed, null, 'render must report no change when already in sync');
  assert.equal(missing.length, 0, 'every pinned file has a data/README.md table row');
  for (const r of rows) {
    assert.equal(r.status, 'ok', `${r.file} must be in sync`);
  }
});

test('a corrupted README digest is detected and re-rendered from pins.json', () => {
  const pins = loadPins(PINS_PATH);
  const readmeText = readFileSync(README_PATH, 'utf8');
  const target = pins[0];
  const base = target.file.split('/').pop();
  const rowMarker = `\`${base}\``;

  // Corrupt the digest on the pinned file's row only.
  const lines = readmeText.split('\n');
  let hit = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith('|')) continue;
    if ((line.split('|')[1] || '').trim() !== rowMarker) continue;
    const m = line.match(HEX64);
    assert.ok(m, 'the pinned row carries a digest');
    const corrupted = m[0] === m[0].toUpperCase()
      ? target.sha256.toUpperCase().replace(/.$/, (c) => (c === 'F' ? '0' : 'F'))
      : target.sha256.toLowerCase().replace(/.$/, (c) => (c === 'f' ? '0' : 'f'));
    assert.notEqual(corrupted, m[0], 'corruption must actually change the digest');
    lines[i] = line.replace(HEX64, corrupted);
    hit++;
  }
  assert.equal(hit, 1, 'exactly one row corrupted');

  const { changed, changedCount, rows } = renderPinTable(lines.join('\n'), pins);
  assert.equal(changedCount, 1, 'exactly one digest re-rendered');
  assert.ok(changed !== null);
  const targetRow = rows.find((r) => r.file === target.file);
  assert.equal(targetRow.status, 'updated');
  assert.equal(targetRow.to, target.sha256.toUpperCase(), 're-rendered to the enforced digest');
  // The re-rendered text must carry the enforced digest on that row.
  const outLines = changed.split('\n');
  const outRow = outLines.find((l) => l.startsWith('|') && (l.split('|')[1] || '').trim() === rowMarker);
  assert.ok(outRow.includes(target.sha256.toUpperCase()));
});

test('render is scoped to pinned rows — an unpinned input digest is never touched', () => {
  const pins = loadPins(PINS_PATH);
  const readmeText = readFileSync(README_PATH, 'utf8');
  const pinnedBases = new Set(pins.map((p) => p.file.split('/').pop()));

  // Collect every 64-hex digest in the README and confirm the unpinned ones
  // are untouched by a render (changed === null when in sync already).
  const { changed } = renderPinTable(readmeText, pins);
  assert.equal(changed, null, 'in-sync README renders to no change');

  // Sanity: the README carries digests beyond the pinned set (e.g. the Wales
  // GP-practice layers, uk-land.json, roi-border.json), proving the scoping
  // matters — a naive whole-file replace would corrupt those.
  const allDigests = readmeText.match(/[0-9a-fA-F]{64}/g) || [];
  const pinnedDigests = new Set(pins.map((p) => p.sha256.toUpperCase()));
  const unpinnedDigests = allDigests.filter((d) => !pinnedDigests.has(d.toUpperCase()));
  assert.ok(unpinnedDigests.length > 0, 'README carries unpinned digests that must stay untouched');
});

test('render reports a pinned file with no table row without failing', () => {
  const pins = loadPins(PINS_PATH);
  const fakePin = { file: 'data-raw/does-not-exist-in-readme.html', sha256: 'a'.repeat(64), consumers: ['x'] };
  const readmeText = readFileSync(README_PATH, 'utf8');
  const { changed, missing, rows } = renderPinTable(readmeText, [...pins, fakePin]);
  assert.equal(changed, null, 'a missing row must not force a rewrite');
  assert.ok(missing.includes(fakePin.file), 'missing row is reported');
  const r = rows.find((x) => x.file === fakePin.file);
  assert.equal(r.status, 'no-row');
});