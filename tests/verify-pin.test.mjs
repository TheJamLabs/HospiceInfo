// G-07a (issue #8) — provenance pins must be enforced, not just recorded.
//
// These tests exercise the real scripts/verify-pin.mjs code paths against the
// real committed files: the recorded digests in data-raw/pins.json must match
// the bytes on disk, a tampered copy must fail, and an absent file must be
// skipped (the consumers' zero-set tolerance). The tamper test works on a
// scratch copy in a temp dir and never touches a committed data-raw file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

import {
  loadPins,
  sha256File,
  verifyPinEntry,
  verifyPins,
  verifyPinsForConsumer,
} from '../scripts/verify-pin.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PINS_PATH = join(root, 'data-raw', 'pins.json');

test('pins.json loads and carries the six consumed pins', () => {
  const pins = loadPins(PINS_PATH);
  assert.ok(Array.isArray(pins));
  assert.equal(pins.length, 6, 'minimal first pass: exactly the six consumed pins');
  for (const p of pins) {
    assert.match(p.file, /^data-raw\//, 'pins are raw inputs');
    assert.match(p.sha256, /^[0-9a-f]{64}$/, 'digest is a lowercase sha256 hex');
    assert.ok(Array.isArray(p.consumers) && p.consumers.length > 0, 'each pin names a consumer');
  }
});

test('every recorded digest matches the committed file bytes', () => {
  const pins = loadPins(PINS_PATH);
  for (const p of pins) {
    const abs = join(root, p.file);
    const actual = sha256File(abs);
    assert.equal(
      actual,
      p.sha256,
      `${p.file}: recorded digest must equal the committed file's SHA-256`
    );
  }
});

test('verifyPins over the real pins reports all ok, no failures', () => {
  const pins = loadPins(PINS_PATH);
  const { results, failures } = verifyPins(pins, { root });
  assert.equal(failures.length, 0);
  assert.equal(results.length, pins.length);
  for (const r of results) assert.equal(r.status, 'ok', `${r.file} should verify ok`);
});

test('a tampered copy fails the pin check (scratch, never touches committed data)', () => {
  const pins = loadPins(PINS_PATH);
  const entry = pins[0];
  const dir = mkdtempSync(join(tmpdir(), 'verify-pin-'));
  try {
    // Copy the real file, then flip one byte so its digest changes.
    const src = join(root, entry.file);
    const tamperedRel = 'tampered.bin';
    const buf = readFileSync(src);
    buf[0] = buf[0] ^ 0xff;
    writeFileSync(join(dir, tamperedRel), buf);

    const tamperedEntry = { ...entry, file: tamperedRel };
    const res = verifyPinEntry(tamperedEntry, { root: dir });
    assert.equal(res.status, 'fail');
    assert.equal(res.reason, 'digest mismatch');
    assert.notEqual(res.actual, res.expected);

    // And the whole-set path reports it as a failure too.
    const { failures } = verifyPins([tamperedEntry], { root: dir });
    assert.equal(failures.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an absent file is skipped, not failed (consumer zero-set tolerance)', () => {
  const pins = loadPins(PINS_PATH);
  const entry = pins[0];
  const dir = mkdtempSync(join(tmpdir(), 'verify-pin-'));
  try {
    // Point the entry at a path that does not exist inside the temp dir.
    const absentEntry = { ...entry, file: 'does-not-exist.bin' };
    const res = verifyPinEntry(absentEntry, { root: dir });
    assert.equal(res.status, 'skipped');
    assert.equal(res.reason, 'absent');

    const { failures } = verifyPins([absentEntry], { root: dir });
    assert.equal(failures.length, 0, 'an absent pin must not be a failure');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a pinned file with no recorded digest is a failure', () => {
  const dir = mkdtempSync(join(tmpdir(), 'verify-pin-'));
  try {
    const f = join(dir, 'x.bin');
    writeFileSync(f, 'payload');
    const res = verifyPinEntry({ file: 'x.bin', sha256: '' }, { root: dir });
    assert.equal(res.status, 'fail');
    assert.equal(res.reason, 'no recorded digest');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sha256File matches an independent hash of the same bytes', () => {
  const pins = loadPins(PINS_PATH);
  const entry = pins.find((p) => p.file.endsWith('.xlsx')) || pins[0];
  const abs = join(root, entry.file);
  const expected = createHash('sha256').update(readFileSync(abs)).digest('hex');
  assert.equal(sha256File(abs), expected);
});

test('per-consumer selection returns only that consumer\'s pins', () => {
  const ni = verifyPinsForConsumer('extract-hospices-ni', { pinsPath: PINS_PATH, root });
  assert.ok(ni.results.length >= 1);
  for (const r of ni.results) {
    const entry = loadPins(PINS_PATH).find((p) => p.file === r.file);
    assert.ok(entry.consumers.includes('extract-hospices-ni'));
  }
  assert.equal(ni.failures.length, 0);

  const merge = verifyPinsForConsumer('merge-hospices', { pinsPath: PINS_PATH, root });
  assert.ok(merge.results.length >= 1);
  assert.equal(merge.failures.length, 0);
});