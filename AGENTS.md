# AGENTS.md — Hospice Finder UK

Operating contract for any agent (or human) working in this repository.
`QWEN.md` carries the multi-agent pipeline contract (stages, artifacts,
rework loops); this file carries the engineering rules that apply to every
change. Read both before editing.

## What this repo is

A static single-page app that maps UK hospice catchment areas, approximated
from GP practice locations. Data lives in `public/data/*.json` (the shipped
snapshot) and `data-raw/` (the committed raw registers, crawl logs and
provenance). The build is `tsc -b && vite build && node scripts/prerender.mjs`
→ `dist/`, published by Cloudflare Pages on every push to `main` (ADR-0014).

- Operator guide: [`docs/MAINTENANCE.md`](docs/MAINTENANCE.md)
- Data provenance, per file: [`data/README.md`](data/README.md)
- Design decisions: [`docs/adr/`](docs/adr/) — one page each, append-only
- Domain vocabulary: [`GLOSSARY.md`](GLOSSARY.md)
- Pipeline contract: [`QWEN.md`](QWEN.md)

## Environment

- **Node 24** (`package.json` `engines`). The toolchain uses `node --test`
  with the built-in runner and `node:` prefixed imports.
- No database, no server. The app is a static SPA; `functions/` holds one
  Pages Function (the start-here postcode fallback, ADR-0037).
- **Network policy.** Tests never touch the network. The build is offline
  except for OSM map tiles, which the browser fetches at runtime. The crawl
  and geocode scripts are the only network-touching code, and they are
  operator-run, paced, resumable and append-only. The shop crawl itself is
  ADR-0044 (headless browser) + ADR-0045 (the per-site crawl log).

## The gate chain

Run these from the repo root, in this order, before committing. Each one is
also a CI job (`.github/workflows/ci.yml`):

```bash
npm ci
npx tsc -b                 # typecheck (no emit)
npm test                   # node --test — see the seam note below
npm run check:layout       # styles.css keeps exactly 3 flex-direction
npm run build              # tsc -b && vite build && node scripts/prerender.mjs
node scripts/validate-tessellation.mjs   # slow (~2 min); run it in the background
npm run check:viewport-height            # needs the build above + chromium
                                         # (npx playwright install chromium);
                                         # ux-review B1 guard, ADR-0046
```

`npm run build-data` regenerates `public/data/*.json` from `data-raw/` and is
**not** part of the gate chain — it is a data-landing step (see
*Updating data* in `docs/MAINTENANCE.md`). Run it twice and diff the outputs
for byte-identity before committing.

### The one test that is expected to fail

`tests/crawl-log.test.mjs` — *"post-crawl completeness: exactly one row per
in-scope hospice"* — **fails by design** until the un-resumed Cycle 10 crawl
is resumed. The crawl log holds 204 of the 208 in-scope hospice rows; the 4
missing rows are Rossendale, Bolton, Halton Haven and Dr Kershaw's — the four
hospice websites the 2026-10-15 field pass already recorded as unreachable.
They are unwritten because the crawl's network could not reach their hosts'
robots checks (ADR-0045, finding F-1). This is a **documented seam, not a
regression**.

- Do **not** "fix" it by editing the expected count, by relaxing the
  assertion, or by deleting the test. The assertion is derived from
  `data-raw/hospices-all.json`, so it reports the real gap.
- The seam closes only by resuming the crawl:
  `node scripts/crawl-hospice-shops.mjs confirm` from a network that can reach
  those hosts, then `node scripts/geocode-shops.mjs`, then re-run the script
  (no-network sync), then `npm run build-data`.
- Every other test must pass. If the seam closes, the test goes green on its
  own — and `tests/doc-counts.test.mjs` will then demand the doc count lines
  be refreshed in the same commit.

## House rules

1. **Counts are derived, never hand-maintained.** No literal row counts, file
   counts or page counts in code, tests or docs. Derive them from the data
   (`hospices-all.json`, `shop-crawl-log.json`, `public/data/*.json`,
   `INFO_PAGES.length`). `scripts/prerender.mjs` and the test suite enforce
   this; `tests/doc-counts.test.mjs` enforces it on the operator docs.
2. **`data-raw/` is append-only.** Never rewrite or reorder an existing row.
   New rows append; retractions are recorded, not deleted.
3. **Zero-network tests.** Tests must not reach the network. The crawl and
   geocode scripts are exercised through their injected seams
   (`crawlRow`, `confirmRow`, `transportFailure`) with `globalThis.fetch`
   stubbed and `setPaceMs(0)`.
4. **Deterministic output.** No timestamps, no `Date.now`, no randomness, no
   environment-derived strings in anything that lands in `dist/` (ADR-0015,
   ADR-0030). LF line endings, exactly one trailing newline per emitted file.
5. **One-page ADRs for non-trivial decisions**, in `docs/adr/`, numbered
   sequentially, never renumbered. A superseding ADR states what it supersedes.
6. **`.agents/` artifacts are the source of truth.** Chat carries summaries
   only. Stage artifacts (`research.md`, `architecture.md`, `qa.md`,
   `security.md`, …) are written by their stage and read by its successor;
   `.agents/pipeline.md` is the state ledger, kept current by the lead.
7. **Verify with the project's own checks**, not by eyeballing.
8. **Do not upgrade dependencies** without an owner decision — the `vite` and
   `xlsx` advisories are tracked as separate backlog items.

## Repository layout

```
data-raw/        committed raw registers, crawl logs, site-config, provenance
public/data/     the shipped snapshot (hospices, practices, shops, catchments)
scripts/         build, extract, crawl, geocode, validate, prerender (node .mjs)
src/             React + TypeScript app source
tests/           node --test suites (*.test.mjs), zero-network
docs/            MAINTENANCE.md, adr/
functions/       Cloudflare Pages Function (start-here postcode fallback)
.agents/         pipeline artifacts and the state ledger
```

## Commit and push

- Work on a branch; never push directly to `main`.
- A push to `main` publishes the site automatically — the commit message is
  the deploy record. Reference the cycle and the ADRs it lands.
- Do not commit `dist/`, `node_modules/`, `.tmp/`, `.qwen/` or `.dev.vars`
  (all git-ignored).