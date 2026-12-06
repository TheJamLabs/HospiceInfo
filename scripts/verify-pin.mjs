// scripts/verify-pin.mjs
// Provenance-pin enforcement (G-07a, issue #8).
//
// `data/README.md` records a SHA-256 digest for every browser-downloaded raw
// input. Historically those digests were prose only — no script checked them,
// so a swapped or corrupted input file would ship silently. This module turns
// the recorded digests into a hard build gate: a consumer script calls
// `verifyPins()` (or the CLI below) before parsing, and a file whose bytes do
// not match its recorded digest fails the build.
//
// Semantics (deliberate, to preserve each consumer's documented zero-set
// tolerance — see extract-hospices-ni.mjs / extract-hospices-wales.mjs):
//   - a file that is ABSENT is SKIPPED, not failed. The consumer scripts
//     already treat an absent raw as a valid zero-set placeholder and exit 0;
//     a pin check must not turn that into a hard fail.
//   - a file that is PRESENT but whose SHA-256 does not match the recorded
//     digest in data-raw/pins.json is a HARD FAIL (exit 1). This is the
//     supply-chain-integrity goal: a tampered or corrupted input never parses.
//   - a pinned file with no recorded digest is a HARD FAIL (a pin that cannot
//     be checked is not a pin).
//
// A legitimately re-fetched source must update its digest in data-raw/pins.json
// (and the prose table in data/README.md) or the build hard-fails — that is the
// intended behaviour (docs/MAINTENANCE.md).
//
// Pins live in data-raw/pins.json (minimal first pass: only the raw inputs the
// consumer scripts actually parse). data/README.md's pin table is rendered
// from pins.json by scripts/render-pin-table.mjs (G-07b / issue #9), and
// `npm run check:pin-table` is a CI gate that fails on drift.
//
// Usage (CLI):
//   node scripts/verify-pin.mjs                      # verify every pinned file
//   node scripts/verify-pin.mjs data-raw/foo.html    # verify one file (if pinned)
//   node scripts/verify-pin.mjs --consumer extract-hospices-ni
//                                                     # verify the pins one consumer reads

import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const PINS_PATH = 'data-raw/pins.json';

// Resolve repo root from this module's location so the CLI works from any cwd,
// while the exported helpers stay cwd-relative like the rest of scripts/.
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadPins(pinsPath = PINS_PATH) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(pinsPath, 'utf8'));
  } catch (err) {
    throw new Error(`cannot read provenance pins (${pinsPath}): ${err.message}`);
  }
  if (!raw || !Array.isArray(raw.pins)) {
    throw new Error(`${pinsPath} must contain a "pins" array`);
  }
  return raw.pins;
}

export function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return createHash('sha256').update(buf).digest('hex');
}

// Verify one pinned entry. Returns a result object; never throws on a mismatch
// (the caller decides whether to exit). `missing` files are reported as
// `skipped` so a consumer's zero-set tolerance is preserved.
export function verifyPinEntry(entry, { root = process.cwd() } = {}) {
  const abs = path.isAbsolute(entry.file) ? entry.file : path.join(root, entry.file);
  if (!fs.existsSync(abs)) {
    return { file: entry.file, status: 'skipped', reason: 'absent' };
  }
  const actual = sha256File(abs);
  const expected = String(entry.sha256 || '').toLowerCase();
  if (!expected) {
    return { file: entry.file, status: 'fail', reason: 'no recorded digest', actual };
  }
  if (actual !== expected) {
    return { file: entry.file, status: 'fail', reason: 'digest mismatch', actual, expected };
  }
  return { file: entry.file, status: 'ok', actual };
}

// Verify a list of entries. Returns { results, failures }. A failure is any
// entry with status 'fail' (present-but-mismatched, or pinned-but-undigestable).
// 'skipped' (absent) entries are not failures.
export function verifyPins(entries, opts = {}) {
  const results = entries.map((e) => verifyPinEntry(e, opts));
  const failures = results.filter((r) => r.status === 'fail');
  return { results, failures };
}

// Verify every pin whose `consumers` includes `consumerName` (or all pins when
// omitted). This is what a consumer script calls at the top, before parsing.
export function verifyPinsForConsumer(consumerName, opts = {}) {
  const pins = loadPins(opts.pinsPath || PINS_PATH);
  const entries = consumerName
    ? pins.filter((p) => Array.isArray(p.consumers) && p.consumers.includes(consumerName))
    : pins;
  const { results, failures } = verifyPins(entries, opts);
  return { results, failures };
}

// Consumer-facing gate: verify the pins one consumer script reads, print the
// outcome, and exit 1 on any failure. Absent files are skipped (the consumer's
// own zero-set tolerance applies); a present-but-mismatched digest hard-fails.
// Call this at the top of a consumer script, before parsing any pinned input.
export function assertPinsForConsumer(consumerName, opts = {}) {
  const { results, failures } = verifyPinsForConsumer(consumerName, opts);
  for (const r of results) {
    if (r.status === 'ok') {
      console.log(`pin ok: ${r.file}`);
    } else if (r.status === 'skipped') {
      console.log(`pin skipped (absent, consumer zero-set applies): ${r.file}`);
    }
  }
  if (failures.length) {
    for (const f of failures) {
      console.error(`pin FAIL: ${f.file} — ${f.reason}`);
      if (f.actual) console.error(`  actual   sha256: ${f.actual}`);
      if (f.expected) console.error(`  expected sha256: ${f.expected}`);
    }
    console.error(
      '\nA legitimately re-fetched source must update its digest in data-raw/pins.json (and data/README.md) — see docs/MAINTENANCE.md. The build hard-fails by design.'
    );
    process.exit(1);
  }
}

function report(results, failures) {
  for (const r of results) {
    if (r.status === 'ok') {
      console.log(`pin ok: ${r.file}`);
    } else if (r.status === 'skipped') {
      console.log(`pin skipped (absent, consumer zero-set applies): ${r.file}`);
    } else {
      console.error(`pin FAIL: ${r.file} — ${r.reason}`);
      if (r.actual) console.error(`  actual   sha256: ${r.actual}`);
      if (r.expected) console.error(`  expected sha256: ${r.expected}`);
    }
  }
  if (failures.length) {
    console.error(
      `\n${failures.length} provenance pin(s) failed. A legitimately re-fetched source must update its digest in data-raw/pins.json (and data/README.md) — see docs/MAINTENANCE.md. The build hard-fails by design.`
    );
  }
}

// CLI entrypoint. Exits 1 on any failure, 0 otherwise.
function main(argv) {
  let consumer = null;
  let pinsPath = PINS_PATH;
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--consumer') {
      consumer = argv[++i];
    } else if (argv[i] === '--pins') {
      pinsPath = argv[++i];
    } else {
      files.push(argv[i]);
    }
  }

  const pins = loadPins(pinsPath);
  let entries = pins;
  if (consumer) {
    entries = pins.filter((p) => Array.isArray(p.consumers) && p.consumers.includes(consumer));
  }
  if (files.length) {
    const wanted = new Set(files.map((f) => path.resolve(REPO_ROOT, f)));
    entries = entries.filter((p) => wanted.has(path.resolve(REPO_ROOT, p.file)));
  }

  const { results, failures } = verifyPins(entries, { root: REPO_ROOT });
  report(results, failures);
  process.exit(failures.length ? 1 : 0);
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  main(process.argv.slice(2));
}