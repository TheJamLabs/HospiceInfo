// scripts/render-pin-table.mjs
// Render data/README.md's provenance-pin digests from data-raw/pins.json (G-07b, issue #9).
//
// data/README.md records a SHA-256 digest for every browser-downloaded raw
// input. W8 (issue #8) made those digests a hard build gate via
// scripts/verify-pin.mjs reading data-raw/pins.json — but the README digests
// were still hand-maintained prose, so the two could drift. This script makes
// the README digests RENDERED from the enforced source: for every pin in
// pins.json it rewrites the digest in that file's raw-inputs table row to the
// value pins.json enforces.
//
// The rewrite is scoped to the table row for each pinned file (the line whose
// first cell is `data-raw/<basename>`), so a digest belonging to an UNPINNED
// input (e.g. the GP-practice Wales layers, uk-land.json, roi-border.json) is
// never touched. The existing case convention of the README is preserved
// (pins.json stores lowercase; the README table uses uppercase).
//
// Modes:
//   node scripts/render-pin-table.mjs            # render in place (rewrite README)
//   node scripts/render-pin-table.mjs --check    # drift gate: exit 1 if README
//                                                 # digests differ from pins.json
//                                                 # (writes nothing)
//
// `--check` is the gate that makes prose and enforcement unable to drift: run
// it after any change to pins.json or data/README.md; a mismatch fails.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPins } from './verify-pin.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const README_PATH = path.join(REPO_ROOT, 'data', 'README.md');
const PINS_PATH = path.join(REPO_ROOT, 'data-raw', 'pins.json');

const HEX64 = /[0-9a-fA-F]{64}/;

// Locate the raw-inputs table row for a pinned file. The row's first cell is
// the bare basename in backticks (e.g. `nhs-wales-...-north-wales.html`); the
// digest lives somewhere in that same line. Returns the line index, or -1 when
// the file has no row (e.g. not documented yet).
function findRowLine(lines, file) {
  const base = path.basename(file);
  const marker = `\`${base}\``;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith('|')) continue;
    const firstCell = line.split('|')[1] || '';
    if (firstCell.trim() === marker) return i;
  }
  return -1;
}

// Render the README digests from pins.json. Returns { changed, rows, missing }.
// `changed` is the rewritten text (or null when nothing changed); `rows` lists
// each pinned file with its row status; `missing` lists pinned files with no
// table row (reported, not failed — a pin may precede its doc row).
export function renderPinTable(readmeText, pins) {
  const lines = readmeText.split('\n');
  let changedCount = 0;
  const rows = [];
  const missing = [];

  for (const pin of pins) {
    const idx = findRowLine(lines, pin.file);
    if (idx === -1) {
      missing.push(pin.file);
      rows.push({ file: pin.file, status: 'no-row' });
      continue;
    }
    const line = lines[idx];
    const m = line.match(HEX64);
    if (!m) {
      rows.push({ file: pin.file, status: 'no-digest' });
      continue;
    }
    const current = m[0];
    // Preserve the README's case convention for this digest.
    const replacement = current === current.toUpperCase()
      ? pin.sha256.toUpperCase()
      : pin.sha256.toLowerCase();
    if (current === replacement) {
      rows.push({ file: pin.file, status: 'ok' });
      continue;
    }
    lines[idx] = line.replace(HEX64, replacement);
    changedCount++;
    rows.push({ file: pin.file, status: 'updated', from: current, to: replacement });
  }

  const changed = changedCount > 0 ? lines.join('\n') : null;
  return { changed, changedCount, rows, missing };
}

function main(argv) {
  const check = argv.includes('--check');
  const pins = loadPins(PINS_PATH);
  const readmeText = fs.readFileSync(README_PATH, 'utf8');
  const { changed, changedCount, rows, missing } = renderPinTable(readmeText, pins);

  for (const r of rows) {
    if (r.status === 'ok') console.log(`pin in sync: ${r.file}`);
    else if (r.status === 'updated') console.log(`pin rendered:  ${r.file} ${r.from} -> ${r.to}`);
    else if (r.status === 'no-row') console.log(`pin has no table row (skipped): ${r.file}`);
    else console.log(`pin row has no digest (skipped): ${r.file}`);
  }
  if (missing.length) {
    console.log(`\n${missing.length} pinned file(s) have no data/README.md table row: ${missing.join(', ')}`);
  }

  if (check) {
    if (changedCount > 0) {
      console.error(
        `\nDRIFT: ${changedCount} data/README.md digest(s) differ from data-raw/pins.json. ` +
        'Run `node scripts/render-pin-table.mjs` to render the table from the enforced pins.'
      );
      process.exit(1);
    }
    console.log('\nno drift: data/README.md digests match data-raw/pins.json');
    process.exit(0);
  }

  if (changed !== null) {
    fs.writeFileSync(README_PATH, changed);
    console.log(`\nrendered ${changedCount} digest(s) into ${path.relative(REPO_ROOT, README_PATH)}`);
  } else {
    console.log('\nno change: data/README.md digests already match data-raw/pins.json');
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (invokedDirectly) {
  main(process.argv.slice(2));
}