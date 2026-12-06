2 2026-10-26 dc261185 e11322ba 2a87a374 5628d8f7
3 2026-10-29 65818ace cc096f17 f7df12fd dd19e8ae
4 2026-10-30 bbe4bde
5 2026-11-08 416d28a
6 2026-11-14 a938e4e 573287e
7 2026-11-15 e573315
8 2026-11-15 d726c7e
9 2026-11-17 914e3a4
10 2026-11-17 71729bd 488a79a f627632 a29d846 32b2eee

## Cycle 4 (2026-10-30)

- 1. GP and charity-shop layers off on first load; hospice markers and
  catchment polygons stay visible; layer state in-memory only, not persisted
  (ADR-0025).
- 2. About-page footer overlap fixed; back-to-map affordance on all info pages
  (arch §3.1–3.2; no dedicated ADR).
- 3. GP and shop precedence de-emphasised: both layers off at load, shops
  ranked before GPs, GPs rendered smaller and muted slate
  (`--hf-gp-fill`) (ADR-0026).
- 4. Auto/Light/Dark theme picker — OS-honouring, user-overridable, `hfuk-theme`
  localStorage key, no-flash boot snippet in `index.html` +
  `scripts/prerender.mjs` (ADR-0024); dark-theme Leaflet CSS overrides
  (ADR-0027).
- 5. "Has Published Service Area" filter removed from all UI; `kind`-based
  provenance (published vs approx catchments) retained in the data and on the
  About page (no dedicated ADR).
- 6. BEACON rebrand: navy `#163a5f` light / `#7dadd6` dark, `--hf-gp-fill`
  `#74879b`/`#8298ad`, self-hosted Archivo 700 + Public Sans 400/600, coral
  `#e06744` on the og-image only, 10 `--hf-*` design tokens (ADR-0028).

Pipeline ADRs this cycle: ADR-0029 (keyless OSM build-time geocoding),
ADR-0030 (reproducible static pipeline).

QA outcome (`.agents/qa.md`): PASS, 0 open Blocking — 11/11 gates green,
including 184/184 SHA-256 double-build match, theme-boot snippet 381 chars in
all 169 HTML shells, 168 `<loc>` in `dist/sitemap.xml`, 507/507 `<script>`
balance in the emitted `index.html`, 3 self-hosted woff2 fonts, and
`npm run check:layout` exit 0.

Security outcome (`.agents/security.md`): PASS, 0 open Blocking. SEC-4-01
(Low — SIL OFL 1.1 licence/attribution missing for the 3 self-hosted woff2
fonts) was fixed in the Stage 9 documentation pass (Licences page,
Typography section, exact OFL attributions). Risk-accepted: SEC-4-02 (Info —
scratch dirs `.qwen/tmp/` + `.tmp/` untracked, zero credentials, gitignored in
the ops pass), SEC-4-03 (Info — dark OSM tileset debt; light tiles in both
themes per ADR-0027), SEC-4-D1 (Low — `hfuk-theme` localStorage
trust-boundary extension, whitelisted on read), SEC-4-D2 (Medium, carried
SEC-F3 — curated JSON trust boundary; human curation is the control),
SEC-4-D3 (Info, carried SEC-F2 — no Content-Security-Policy; the only inline
JS is the frozen theme-boot snippet).

## Cycle 5 (2026-11-08)

- 1. Scotland register append: PalliativeCare Scotland directory (Wayback
  pin 20260514160126, 17,723 B) appended via explicit equivalence mapping
  (ADR-0032): exactly two new rows — `sc-pcs-30` "Marie Curie Hospice",
  Edinburgh and `sc-pcs-58` "Queen Margaret Hospital Hospice Ward (Ward 16)",
  Dunfermline. Scotland 32 → 34 (3 CS + 29 OSCAR + 2 PCS); merged total
  161 → 192 (en 152, sc 34, ni 6, wales 0).
- 2. The 2026-11-08 12:53 partial append (`sc-pcs-76` Ayrshire, `sc-pcs-75`
  Melrose — both register duplicates) is retracted; rows 1–32 remain the
  pre-image oracle (ADR-0032, Context).
- 3. Wales final gate H5-1 resolved VERIFIED-NEGATIVE: the live 2026-11-08
  fetch of the NHS Wales P&I page (SHA-256-pinned in `.agents/
  implementation.md`) confirms the list is under review and absent — 0 is
  the verified final value under ADR-0020 (zero-set, not a skipped
  request). Re-poll when the review lifts.
- 4. Landing chain re-run green: merge 192 / 0 dup; geocode exit 1 by
  design (0 new; 9 pre-existing C3 BT posture gaps); build-data 192 rows /
  178 labelled cells / 138 shops / 11,014 practices (11,002 geocoded,
  12 unplaced); validate-tessellation 100.00% coverage, 0 slivers,
  1 empty cell (ni-r5), overlap 0.0060 deg² (FQ5-L1 informational);
  build ×2 byte-identical (200 shells / 199 `<loc>` / 215 files,
  disk-verified 2026-11-08); `npm run check:layout` exit 0.

Pipeline ADRs this cycle: ADR-0031 (OSCAR primary Scotland source and id
scheme), ADR-0032 (PCS append id scheme and equivalence-mapping dedupe).

QA outcome (`.agents/qa.md`): PASS, 0 open Blocking — 6/6 landing gates
green (gates 2–5 re-run post-landing, 2026-11-08); FQ5-L1 (pairwise
overlap 0.0000 → 0.0060 deg²) classified Informational, no gate impact.

Security outcome (`.agents/security.md`): PASS, 0 open Blocking —
SEC5-L1 (ast-map rect z-ordering), SEC5-L2 (12 unplaced rows hidden by
ADR-0012 policy), SEC5-L3 (Nominatim header in build-data.mjs), SEC5-L4
(land-mask reuse), SEC5-L5 (scratch hygiene) — all Informational. Carried:
SEC-4-02 (scratch dirs), SEC-4-03 (dark-tile debt, ADR-0027).

Landing commit: **`416d28a`** (2026-11-08) — one commit (36 files,
+26,579/−146), pushed to `origin/main`, auto-published by Cloudflare
Pages (ADR-0014). Rollback = `git revert 416d28a` + push (byte-exact
deterministic build).

## Cycle 6 (2026-11-14)

- 1. Wales landed: five NHS Wales P&I regional sub-pages as primary raw,
  hospices-only scope (ADR-0033); 17 hospice rows kept of 31 source rows
  (14 hospital-based excluded by additive-negative token matching).
- 2. NI catchments clipped to the admin ring; SC overlap gated by a reduced
  JITTER nudge (ADR-0034); per-kind tessellation — adult and children's
  catchments separate (ADR-0035); per-kind coverage gate with the children's
  shortfall risk-accepted (ADR-0036).
- 3. Per-kind children's mode: children's hospices hidden by default, shown
  on request, with adult catchments hidden when children's mode is on; no
  children's designation existed in the data, so 21 rows matching
  `/children/i` drove the gate decisions.
- 4. Postcode-search normaliser (`src/lib/postcodes.ts`) — the C6-3 normaliser
  feeding the tier-1 lookup.
- 5. Merged total 192 → 208 (en 152, sc 33, wales 17, ni 6); 194 catchments.
  The inv-6 C6-2 tessellation Blocking was resolved at closeout with a
  `mergeTwo` sliver-drop fix plus per-pair risk-accepted waivers (B1
  0.001983171, James 2026-11-14; ACCORD 0.000488618, lead 2026-11-15);
  validator GREEN — 194 catchments, 0 empty, 0 slivers.

Pipeline ADRs this cycle: ADR-0033 (Wales five regional sub-pages,
hospices-only scope), ADR-0034 (NI clip ring + SC jitter), ADR-0035 (per-kind
tessellation), ADR-0036 (per-kind coverage gate; children's shortfall
risk-accepted).

QA outcome (`.agents/qa.md` C6): PASS, 0 Blocking (2026-11-10) — Q6-1
risk-accepted (C6-2 T1 L/L corner degeneracy, duplicated seam primitives).

Security outcome (`.agents/security.md` C6): PASS, 0 Blocking — FULL AUDIT.

Landing commits: **`a938e4e`** (2026-11-14, ship) and **`573287e`**
(2026-11-15, closeout — sliver-drop fix + validator GREEN), pushed to
`origin/main`, auto-published by Cloudflare Pages (ADR-0014). The ledger's
pre-rewrite ship SHA `f141a71` is unresolvable after main's history rewrite;
`a938e4e` is the current equivalent.

## Cycle 7 (2026-11-15)

- 1. Mobile 375 px layout: Start-here sheet default-open with CSS disclosure
  (ADR-0038), footer-carried mobile nav + 4-line header (ADR-0039),
  scroll-region budget — map plus at most one reachable surface (ADR-0040),
  `--hf-sheet-h` sheet-height token (ADR-0041), and `ContainerResizeInvalidator`
  (ResizeObserver → `map.invalidateSize`).

Pipeline ADRs this cycle: ADR-0038 (mobile StartHere CSS disclosure),
ADR-0039 (mobile nav carried by the footer), ADR-0040 (mobile scroll-region
budget), ADR-0041 (`--hf-sheet-h` sheet-height token).

QA outcome (`.agents/qa-cycle7.md`): PASS, 0 Blocking — risk-accepted debt
carried (C7-QA-1/2/3).

Security outcome (`.agents/security-cycle7.md`): PASS, 0 Blocking —
risk-accepted C7-SEC-2 (§8.9 a11y gate) carried.

Landing commit: **`e573315`** (2026-11-15) — exact 10-path commit, pushed to
`origin/main`, auto-published by Cloudflare Pages (ADR-0014); 23/23 tests,
byte-identical double build. `docs/MAINTENANCE.md`'s C7 section deliberately
excluded, ships with C8.

## Cycle 8 (2026-11-15)

- 1. Online postcode fallback tier-2: stateless Cloudflare Pages Function
  proxy (`functions/api/postcodes/`) forwarding to the owner's self-hosted
  postcodes.io (`POSTCODES_IO_BASE`, behind Cloudflare Access), with
  client-side point-in-polygon against `practices.json` on the start-here
  flow (ADR-0037). Shape validation returns 400 on malformed input; the
  function never leaks the upstream credential.
- 2. Live hotfixes during the publish probe: C8-OPS-1 (route reads
  `context.params`, the current runtime key), C8-OPS-2 (decode the
  percent-encoded wildcard segment before the shape test), C8-OPS-3
  (`pointInCell` skips repeated vertices / zero-length edges — the live band
  had degraded and hard-rejected every tier-2 lookup).

Pipeline ADRs this cycle: ADR-0037 (online postcode fallback: Pages Function
proxy + client-side point-in-polygon).

QA outcome (`.agents/qa-cycle8.md`): round 1 FAILED with 2 Blocking (B1
not-found copy, B2 400 body) — both resolved 2026-11-15; final PASS, 0
Blocking.

Security outcome (`.agents/security-cycle8.md`): PASS, 0 Blocking — SEC-8-01
(Low, risk-accepted, design-level) carried.

Landing commit: **`d726c7e`** (2026-11-15) — pushed to `origin/main`,
auto-published by Cloudflare Pages (ADR-0014); 23/23 tests, byte-identical
double build. The ledger's pre-rewrite ship SHA `4389694` is unresolvable
after main's history rewrite; `d726c7e` is the current equivalent.

## Cycle 9 (2026-11-17)

- 1. Mobile menu panel + CTA row (ADR-0043, supersedes ADR-0039 for the
  header): M1/M2 hamburger header, M3 CTA row + FAB restyle, D1 About-page
  footer overlap fix.

Pipeline ADRs this cycle: ADR-0043 (mobile menu panel + CTA row; supersedes
ADR-0039 for the header).

QA outcome (`.agents/qa-cycle9.md`): PASS, 0 Blocking, 0 rework rounds — all
7 command gates green.

Security outcome (`.agents/security-cycle9.md`): PASS, 0 Blocking, 0 rework
rounds — 3 risk-accepted items carried.

Landing commit: **`914e3a4`** (2026-11-17) — 18 files, pushed to
`origin/main`, auto-published by Cloudflare Pages (ADR-0014); 26/26 tests,
byte-identical double build, sitemap 215 `<loc>`.

## Cycle 10 (2026-11-17)

- 1. Charity-shop website crawl (data-only cycle): owner decision is
  crawl-coverage for every hospice charity-shop list — 150 known sites plus
  DDG `uddg` discovery for the 58 without websites (190-row pool). Shop
  identity pass-through in the data build (ADR-0043, shop-identity),
  headless-browser fallback tier for machine-unreadable lists (ADR-0044), and
  the committed `data-raw/shop-crawl-log.json` as both audit record and
  resumable state (ADR-0045). Existing 138 `shops-website.json` entries
  byte-preserved; new entries appended (ids 138+); depth = name + address +
  postcode only into the unchanged schema.
- 2. Closed at the documented clean seam: 204 of 208 crawl-log rows written;
  the 4 unwritten F-1 confirm rows are persistent transport failures from the
  crawl network vantage (non-terminal by design), resumable via
  `node scripts/crawl-hospice-shops.mjs confirm`. Charity shops total 140.

Pipeline ADRs this cycle: ADR-0043 (shop identity pass-through in the data
build), ADR-0044 (headless browser for the shop crawl), ADR-0045 (the
committed shop-crawl log as record and state).

QA outcome (`.agents/qa.md` Cycle 10 §): PASS, 0 Blocking, 0 rework — G0–G4 +
G6 PASS on fresh re-runs; G5 46/47, the sole failure being the documented
G2-coupled completeness test (204 vs 208 crawl-log rows = the documented
clean seam, expected, not a defect).

Security outcome (`.agents/security.md` Cycle 10 §): PASS, 0 Blocking — FULL
AUDIT; 12 findings SEC10-01…12 all risk-accepted, 6 design-level (none
Blocking).

Landing commits: **`71729bd`** (stages 1–3: research + architecture + ADRs),
**`488a79a`** (stage 4: PM work list), **`f627632`** (stage 5: implementation
at the documented clean seam), **`a29d846`** (stages 6–7: QA + Security),
**`32b2eee`** (stage 8: DevOps + ledger closeout) — all 2026-11-17/18, pushed
to `origin/main`, auto-published by Cloudflare Pages (ADR-0014). The crawl
resume (issue #11) remains owner-gated; the seam stays red until it lands.
