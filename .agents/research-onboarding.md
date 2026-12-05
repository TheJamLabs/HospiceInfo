# Onboarding Research — standards-gap assessment (2026-12-04)

> **Run type:** `/onboard-project` (Engineering Lead, single run). This artifact
> is the **onboarding** research pass: an as-built assessment of
> `TheJamLabs/HospiceInfo` at `main` @ `32b2eee` (2026-11-18, "Stage 8 (DevOps) —
> Cycle 10") measured against the house standard encoded in the pipeline skills
> and the repo's own contract (`QWEN.md`, `docs/MAINTENANCE.md`). It does
> **not** supersede the per-cycle research artifacts (`research.md` = Cycle 7,
> `research-cycle8/9/10.md`); those remain the record of their cycles.
>
> **Read-only constraint:** no production code was modified. Every finding
> below cites a file path, a command executed this pass, or a prior artifact.

---

## 1. As-built state (verified 2026-12-04)

### 1.1 Product

Hospice Finder UK — interactive UK hospice map, 208-hospice committed snapshot
(England 152, Scotland 33, Wales 17, NI 6) with approximated GP-practice
catchments. Vite + TypeScript static site, Cloudflare Pages (git-connected,
ADR-0014), postcodes.io proxy as a Pages Function. Prior pipeline history:
Cycles 1–10 plus a 2026-10-24 bugfix pipeline, all ledgered in
`.agents/pipeline.md` (3,013 lines).

### 1.2 Repo hygiene

| Item | State | Evidence |
|---|---|---|
| Default branch | `main` @ `32b2eee`, tracking `origin/main`; only branch on the remote | `gh api repos/TheJamLabs/HospiceInfo/branches` |
| Open issues / PRs | **0 / 0** | `gh repo view` (`issues.totalCount: 0`), `gh pr list --state all` (empty) |
| Milestones | **none** | `gh api .../milestones` (empty) |
| Labels | GitHub defaults only — no custom schema | `gh label list` |
| `AGENTS.md` | **absent** | `ls AGENTS.md` → not found |
| Lint / format config | **absent** — no ESLint/Prettier config, no lint script | `ls .eslintrc* eslint.config.* .prettierrc*` → none; `grep lint package.json` → none |
| `CONTRIBUTING.md` / `SECURITY.md` / `CODE_OF_CONDUCT.md` | **absent** | `ls` → none |
| Repo topics | `null`; `homepageUrl` empty despite `site-config.json` declaring `siteUrl: https://hospiceinfo.pages.dev` | `gh repo view --json repositoryTopics,homepageUrl` |
| License | GPL-3.0-only declared in `package.json` + `docs/adr/0042-gpl-3-0-license.md`; no `LICENSE` file at root | `grep license package.json`; `ls docs/adr/0042*` |
| `.github/` | **absent** — no workflows, no issue templates, no PR template | `ls .github` → not found |

### 1.3 Build / test state (commands executed this pass)

| Check | Result |
|---|---|
| `npm ci` | clean install (Node v24.22.2) |
| `npx tsc -b` (local `node_modules/.bin/tsc`) | **exit 0** — type-check green |
| `npm test` | **46/47 pass, 1 fail** (~3.2 s) |
| The failing test | `tests/crawl-log.test.mjs:151` "post-crawl completeness: exactly one row per in-scope hospice" → `AssertionError: expected 208 rows, got 204` at `:158` |
| `npm audit` | **3 vulnerabilities: 1 moderate, 2 high** (details §1.4) |
| Secrets scan | no hardcoded credentials; only env-var *name* references (`POSTCODES_ACCESS_CLIENT_SECRET` in `functions/api/postcodes/[postcode].ts`; Cloudflare Pages secrets / `.dev.vars` mentioned in `GLOSSARY.md:181`) |

### 1.4 Dependency advisories (verified `npm audit --json` this pass)

| Package | Severity | Direct? | Used where | Fix available? |
|---|---|---|---|---|
| `vite@5.4.21` | **high** (path traversal in optimized-deps `.map` handling) | yes | dev/build only | **yes** — `vite@6.4.6` is the latest 6.x; `vite@6.4.x` depends on `esbuild ^0.25.0` |
| `esbuild@0.21.5` | moderate (dev-server request exposure) | no (via vite) | dev/build only | yes, via the vite 6 upgrade |
| `xlsx@0.18.5` | **high** (prototype pollution GHSA-4r6h-8v6p-xvw6; ReDoS GHSA-5pgg-2g8v-p4x9) | yes | **build-time only** — `scripts/extract-hospices-ni.mjs`, `scripts/merge-hospices.mjs`; never in `src/` or `functions/` | **no** — `0.18.5` is the last release on npmjs (SheetJS moved to their own registry); `npm audit` reports "No fix available" |

### 1.5 The failing test is a *documented seam*, not a regression

The 204-vs-208 failure is fully documented in the prior pipeline and must not
be re-discovered as "broken":

- `.agents/qa.md:424` — gate **G2 completeness: OPEN** — "Log has 204/208 rows;
  4 confirm rows unwritten after 3 attempts each (documented clean seam, not a
  defect)." The 4 ids are named at `.agents/qa.md:433`: `en-1-122650868`,
  `en-1-106965965`, `en-1-134598723`, `en-1-123327578`.
- `.agents/qa.md:446` — Cycle 10 QA verdict **PASS, 0 Blocking**; the seam and
  the F-1 transport-failure test gap are both **risk-accepted and carried**.
- `.agents/ops-cycle10.md` §7.1 — resume procedure: `node scripts/
  crawl-hospice-shops.mjs confirm` → `pool` → `npm run build-data && npm test &&
  npx tsc -b`, expecting log 204 → **208 rows**, suite **47/47**.
- Verified this pass: `data-raw/shop-crawl-log.json` has `entries.length ===
  204`; outcome distribution `skipped-robots: 105, no-website: 83, ok: 9,
  no-shop-page: 5, unreadable: 1, not-found: 1`. `data-raw/hospices-all.json`
  has 208 rows. `data-raw/shops-website.json` has **140** entries.

**Consequence for the gap audit:** the *data* gap (4 unwritten rows) is an
owner-gated crawl resume (needs a reachable network). The *test* gap is that
the assertion hard-codes `208` instead of deriving it from
`hospices-all.json` — a doc-rot-shaped defect in the test itself. Both are
backlog items; they are not the same item.

### 1.6 Documentation currency (verified this pass)

| File:line | Says | Reality |
|---|---|---|
| `docs/MAINTENANCE.md:12` | "138 shops" | `shops-website.json` has **140** |
| `docs/MAINTENANCE.md:414` | "138 shops (unresolved 0)" | 140 |
| `scripts/prerender.mjs:6` + `:267` | "Emits 171 shell pages" / `'[prerender] emitted 171 files ('` | literal count in a **script**, not just prose — the highest-value stale literal |
| `docs/build-log.md` | 88 lines, ends at Cycle 5 (`416d28a`, 2026-11-08) | Cycles 6–10 landed but are **not** in the build-log; they live only in `.agents/pipeline.md` |
| `data/README.md:87` | "17 of the 140 shops" | 140 correct here; the ratio sentence is the one to re-derive |
| `README.md:164` | "140 shops" | correct |

Note the repo's own rule (`docs/MAINTENANCE.md`): counts are **derived, not
typed**. Every stale literal above is a violation of the repo's own contract.

### 1.7 Provenance pins recorded but unenforced

`data/README.md` records SHA-256 digests for 6 browser-downloaded inputs
(Wales main-sites `4400D055…`, Wales branch `20D00E66…`, RQIA xlsx `3A977F29…`,
4 NHS Wales regional pages `38D610AB…`/`1B007657…`/`B9EFE1CE…`/`1B77130A…`/
`24694D6B…`). Verified this pass: **no script verifies any of them** —
`grep -rn "4400D055" scripts/` → 0 hits; the only SHA-256 checking in the repo
is in `scripts/fetch-uk-land.mjs` and `scripts/land-mask.mjs` (a different
input family). The pins are prose, not enforcement.

### 1.8 Pipeline state at HEAD

`.agents/pipeline.md` Cycle 10 ledger (line 2662+): stages 1–8 **done and
lead-verified**; stages 9 (Documentation), 10 (Hindsight integration), 11
(Report) marked **pending** — but `docs/` and `.agents/hindsight.md` carry
Cycle 9/10 content and the bank was last touched 2026-11-18, so the ledger's
"pending" rows are stale relative to the tree. The ledger also records that a
prior coder sub-session **overwrote** `research-cycle10.md` and the lead
restored it — a precedent for why this run writes cycle-suffixed,
append-only artifacts.

### 1.9 Hindsight bank

Bank `coding-agent::HospiceInfo` **exists** and is populated: 6 pages
(Conventions and patterns, Key decisions and rationale, Component map, Core
concepts, Cycle 9 initiative, Initiatives and enhancements), last updated
2026-11-18. The repo's own `.agents/hindsight.md` flags **stale bank entries**
from the 2026-10-24 bugfix pipeline — reconciliation is part of this run, not a
new finding.

---

## 2. Standards-gap audit

Measured against the house standard (secret hygiene, tests, CI/CD, security,
documentation, hindsight memory, GitHub backlog discipline) **and** the repo's
own contract (`QWEN.md` gate chain, `docs/MAINTENANCE.md` derived-counts rule).
Where the repo defines its own standard, that takes precedence — noted per gap.

| id | Gap | Standard / rule | Severity | Evidence |
|---|---|---|---|---|
| G-01 | Test suite not green: 46/47; completeness assertion hard-codes `208` instead of deriving from `hospices-all.json` | house: tests green before landing; repo: `docs/MAINTENANCE.md` "counts derived, not typed" | **High** (suite red blocks every future landing gate) | `tests/crawl-log.test.mjs:151,158`; `npm test` this pass |
| G-02 | No CI: nothing runs the gate chain on push/PR | house: CI/CD; repo: `QWEN.md` gate 1 (`npm run build`) | **High** | `.github/` absent; `gh api .../actions` n/a |
| G-03 | `vite@5.4.21` carries a high advisory; fix exists (`vite@6.4.6`) | house: dependency health | **High** | `npm audit --json` this pass |
| G-04 | `xlsx@0.18.5` carries 2 high advisories, no npm fix; build-time only | house: dependency health | **Medium** (scoped: build-time, pinned committed input, not served) | `npm audit --json`; `grep -rln xlsx scripts/ src/ functions/` |
| G-05 | Stale count literals in docs **and** one in a script (`prerender.mjs` "171") | repo: `docs/MAINTENANCE.md` derived-counts rule | **Medium** | §1.6 table |
| G-06 | `docs/build-log.md` ends at Cycle 5; Cycles 6–10 missing | repo: build-log is the landing record | **Medium** | `docs/build-log.md` (88 L, last entry `416d28a`) |
| G-07 | 6 SHA-256 provenance pins recorded in prose, enforced by nothing | house: supply-chain integrity; repo pattern exists (`fetch-uk-land.mjs`, `land-mask.mjs`) | **Medium** | §1.7 |
| G-08 | No `AGENTS.md` — durable repo knowledge lives only in 3,000 lines of `pipeline.md` + `QWEN.md` | house: repo memory | **Medium** | `ls AGENTS.md` → absent |
| G-09 | No lint/format decision recorded (neither config nor deliberate absence) | house: code quality | **Low** | §1.2 |
| G-10 | GitHub discoverability: no topics, no `homepageUrl` despite a declared site URL | house: backlog/repo discipline | **Low** | `gh repo view --json repositoryTopics,homepageUrl` |
| G-11 | Backlog discipline: 0 issues, 0 milestones, default labels only — every open work item is invisible to GitHub | house: GitHub backlog discipline; repo: `QWEN.md` work-list contract | **High** (this run closes it) | `gh repo view`, `gh api .../milestones`, `gh label list` |
| G-12 | Bank predates this assessment; repo's own hindsight notes flag stale entries | house: hindsight memory | **Low** | §1.9; `.agents/hindsight.md` |
| G-13 | 5 owner decisions open, none tracked anywhere | repo: `.agents/ops-cycle10.md` §7; `data/README.md` "pending James's confirmation" | **Medium** (they gate G-01's data half and G-04's disposition) | §3 below |
| G-14 | Cycle 10 ledger rows 9–11 say "pending" though the tree shows the work landed | repo: ledger is the state record | **Low** | `.agents/pipeline.md:2708-2710` vs `docs/`, `.agents/hindsight.md` |

### Risk-accepted, not re-raised (verified carried in prior artifacts)

- **SEC-4-D3 / SEC-F2** — no CSP header; carried as documented debt
  (`.agents/security.md:87`).
- **SEC-4-01** — missing OFL attribution for shipped fonts (Low,
  `.agents/security.md:13`).
- **SEC-4-03** — dark-tiles debt (ADR-0027).
- **SEC10-01/02/03/05/07/12** — crawl-subsystem design-level trust-boundary
  findings, all risk-accepted 2026-11-17 (`.agents/security.md:341-352`).
  SEC10-01/02/07 are explicitly flagged as **owner-decision hardening
  candidates** (ADR-0044) → folded into G-13-2.
- **F-1 transport-failure unit-test debt** (`.agents/qa.md:446`,
  `.agents/ops-cycle10.md` §7.2) — test the probe-fetch layer so 429/5xx/timeout
  → no row written. Carried; becomes a backlog task under G-01's umbrella.

---

## 3. Owner decisions open (G-13 detail)

These are the owner's to make; this run records them, does not decide them.

| id | Decision | Source |
|---|---|---|
| G-13-1 | Resume the shop crawl (`confirm` → `pool` → rebuild) to close 204→208 and turn the suite 47/47 | `.agents/ops-cycle10.md` §7.1; needs a reachable network + the owner's run |
| G-13-2 | ADR-0044 hardening candidates SEC10-01/02/07 (redirect-steered egress, cross-site shop links, hostile-page JS) | `.agents/ops-cycle10.md` §7.3; `.agents/security.md:341,342,347` |
| G-13-3 | Clean `shop-139`'s address (`£151,000 (approx)` page prose) in `data-raw/shops-website.json` **before** any re-crawl of foylehospice.com | `.agents/ops-cycle10.md` §7.5; SEC10-05 carry-forward |
| G-13-4 | `xlsx`: replace with a maintained reader vs carry as scoped build-time risk-accept | §1.4; no npm fix exists |
| G-13-5 | Confirm the two Welsh Government DataMap catalog URLs | `data/README.md` rows for `gp-practices-wales-main/branch-2026-10.json` ("pending James's confirmation, procedure 2") |

---

## 4. What is *not* a gap (checked, clean)

- **Secrets hygiene:** clean — no hardcoded credentials anywhere; env-var names
  only; `.dev.vars` referenced as documentation, not committed (§1.3).
- **Type-check:** green (`tsc -b` exit 0 this pass).
- **Test coverage shape:** 9 test files, 47 tests, zero-network by design
  (`tests/handler.test.mjs` header) — the *shape* is right; only the one
  completeness assertion is defective.
- **Data provenance discipline:** `data/README.md` is genuinely excellent
  (sources, fetch dates, SHA-256, row counts) — the gap is enforcement (G-07),
  not documentation.
- **ADR discipline:** 45 ADRs, numbered, with a documented numbering correction
  in the Cycle 10 ledger (`.agents/pipeline.md:2752`). The duplicate `0043`
  filename found by a naive `ls | sort` check is a **false positive** — the
  ledger records that the prior "ADR-0042 shop-crawling-policy" claim was
  corrected and `0043` is referenced consistently; no action.
- **Prior-cycle artifacts:** complete and internally consistent; this run
  extends, never overwrites (cycle-suffix convention).

---

## 5. Open questions for the user

1. **G-13-1 (crawl resume):** will the owner run the crawl from a reachable
   network, or should the 4 seam rows be recorded as a dated accepted exception
   instead? (This decides whether G-01's data half closes or stays open.)
2. **G-13-4 (xlsx):** replace `xlsx` with a maintained reader, or carry the
   scoped build-time risk-accept? (Recommendation: carry now, schedule
   replacement — it is build-time-only against a pinned committed file.)
3. **G-09 (lint):** adopt a minimal ESLint+Prettier baseline, or record a
   deliberate "no linter" risk-accept? (Either is fine; the *decision* is what
   is missing.)
4. **G-13-5 (Wales URLs):** can the owner confirm the two Welsh Government
   DataMap catalog URLs so the provenance record can be completed?

---

## 6. Verification log (commands executed this pass, read-only)

| # | Command | Result |
|---|---|---|
| 1 | `npm ci` | clean (Node v24.22.2) |
| 2 | `./node_modules/.bin/tsc -b` | exit 0 |
| 3 | `npm test` | 47 tests, 46 pass, 1 fail (`crawl-log.test.mjs:158`, 204 ≠ 208) |
| 4 | `npm audit --json` | 3 vulns: vite high (direct), esbuild moderate (via vite), xlsx high ×2 (direct, build-time) |
| 5 | `npm view vite version` / `npm view xlsx version` | vite latest 8.4.1 (6.4.6 = latest 6.x); xlsx latest 0.18.5 (no newer) |
| 6 | `grep -rln xlsx scripts/ src/ functions/` | xlsx only in `scripts/` (build-time) |
| 7 | `node -e` over `shop-crawl-log.json` | 204 entries; outcome distribution as §1.5 |
| 8 | `node -e` over `shops-website.json` | 140 entries |
| 9 | `grep -rn "4400D055\|3A977F29" scripts/` | 0 hits — pins unenforced |
| 10 | `gh repo view / gh api branches / gh pr list / gh label list` | main only; 0 issues; 0 PRs; 0 milestones; default labels; topics null; homepageUrl empty |
| 11 | secrets grep over `src/ scripts/ functions/` | no hardcoded credentials |
| 12 | `git status --short` | clean — no code modified by this run |