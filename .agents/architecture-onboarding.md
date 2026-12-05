# Architecture — Onboarding run (2026-12-04): target state for the standards gaps

> **Run type:** `/onboard-project` (Engineering Lead). This is the **onboarding**
> architecture: the target-state shape for closing the standards gaps found by
> `.agents/research-onboarding.md` (2026-12-04). It does **not** restate the
> product architecture (landed Cycle 10 state, ADR-0001…ADR-0045, `docs/adr/`);
> it specifies only the shape of the work that brings the repo up to the house
> standard. It does not supersede `architecture.md` (Cycle 7) or
> `architecture-cycle8/9/10.md`.
>
> **Read-only constraint:** no production code is changed by this run. Every
> target below is tied to a gap id (G-01…G-14) and, where the repo's own
> contract governs, to the rule that governs it (`QWEN.md`,
> `docs/MAINTENANCE.md`).

---

## 1. Target-state summary

| Area | As-built (2026-12-04) | Target state | Gap ids |
|---|---|---|---|
| Test suite | 46/47 green; completeness assertion hard-codes `208` | 47/47 green; the assertion is a **derived** invariant, not a hand-maintained literal | G-01 |
| CI | none | one GitHub Actions workflow: install → type-check → test → build → layout-check, on push to `main` + every PR | G-02 |
| Dependencies | `vite@5.4.21` (high advisory), `xlsx@0.18.5` (2 high, build-time only, no npm fix) | no known-high advisory on the production path; build-time deps upgraded or pinned with a recorded, dated risk-accept | G-03, G-04 |
| Docs currency | 5 stale count literals (one inside a script); build-log ends at Cycle 5 | counts derived from data or single-sourced; build-log current to the last landed cycle | G-05, G-06 |
| Supply-chain provenance | 6 SHA-256 pins recorded in prose only | pins enforced by the scripts that consume the files they pin | G-07 |
| Repo hygiene | no `AGENTS.md`, no lint/format decision, no topics, no `homepageUrl` | `AGENTS.md` present; lint decision recorded; discoverability metadata set | G-08, G-09, G-10 |
| Backlog discipline | 0 issues, 0 milestones, default labels only | every open work item is an issue, labelled, in a milestone | G-11 |
| Memory | bank exists, 6 pages, last touched 2026-11-18; repo's own notes flag stale entries | bank current with landed state + this run; stale entries reconciled | G-12 |
| Owner decisions | 5 open, tracked nowhere | each decided or explicitly deferred, with owner and date recorded | G-13 |
| Ledger | Cycle 10 rows 9–11 "pending" though work landed | ledger matches the tree | G-14 |

---

## 2. Target state per gap

### 2.1 G-01 — green test suite via a derived completeness invariant

**Rule:** `docs/MAINTENANCE.md` procedure 1 — `npm run build-data && npm test &&
npx tsc -b`, all green, before any landing. House standard: tests green before
landing.

**Target:** `tests/crawl-log.test.mjs` passes, and the completeness assertion
stops being a hand-maintained `208` literal. It is **derived** from
`data-raw/hospices-all.json`, so it stays true when the register changes and
fails only when the crawl log genuinely drifts. This applies the repo's own
"counts are derived, not typed" rule to the test suite.

Shape:

```
expected = read('data-raw/hospices-all.json').length            // 208 today, derived
actual   = read('data-raw/shop-crawl-log.json').entries.length  // 204 today
assert.equal(actual, expected, 'crawl log covers every in-scope hospice')
```

Two sub-decisions, and they are **not** the same:

- **(a) assertion shape** — derive it. A literal is a second copy of a fact that
  already lives in the data.
- **(b) the underlying 204-vs-208 gap** — this is **G-13-1 (owner decision)**,
  not an architecture question. The 4 missing rows are the un-resumed crawl
  (`skipped-robots` fail-safe; ids named at `.agents/qa.md:433`). Until the
  owner re-runs the crawl from a reachable network, the honest options are:
  resume the crawl (closes it), or record the 4 as a dated, named accepted
  exception in the test's own skip list. The test rewrite must not silently
  paper over (b).

**Companion task (carried debt, F-1):** add the transport-failure unit test
(`.agents/ops-cycle10.md` §7.2) so 429/5xx/timeout → no row written and
`not-found` is never emitted from a transport failure. This is the test that
*proves* the seam behaviour the completeness assertion depends on.

**Effort:** S (assertion rewrite + F-1 test). **Risk:** low — test-only.

### 2.2 G-02 — continuous integration

**Rule:** house standard (CI/CD); repo's `QWEN.md` gate 1 (`npm run build`).

**Target:** a single `.github/workflows/ci.yml` running on `push` to `main` and
every `pull_request`, executing the repo's own documented gate chain in order:

```
npm ci
npx tsc -b                 # type-check (tsconfig include: ["src"])
npm test                   # node:test — 47 tests, zero-network by design
npm run build              # tsc -b && vite build && node scripts/prerender.mjs
npm run check:layout       # scripts/check-map-layout.mjs
```

Design constraints:

- **Node version:** the repo declares no `engines`; local is `v24.22.2`. Pin
  `node-version: 24` and record the choice in `AGENTS.md` (G-08) so CI cannot
  drift from the developer's version.
- **No secrets needed.** The suite is zero-network by design
  (`tests/handler.test.mjs` header: "Zero network … Credentials are
  placeholders only"). CI needs no `POSTCODES_ACCESS_CLIENT_SECRET`.
- **Build determinism** (ADR-0015) makes the build step a real signal, not a
  flaky one. Keep it in CI.
- **Audit gate:** add `npm audit --audit-level=high` as a **non-blocking**
  (`continue-on-error`) job first; flip it to blocking once G-03/G-04 land. A
  blocking audit gate today reds the workflow on day one and gets ignored.

**Effort:** S. **Risk:** low — new file only.

### 2.3 G-03 / G-04 — dependency advisories

**Rule:** house standard (dependency health); repo's own carry-forward
`.agents/ops-cycle10.md` §7.4 already names this work.

| Package | Severity | Direct? | Where used | Fix | Target action |
|---|---|---|---|---|---|
| `vite@5.4.21` | high (path traversal in optimized-deps `.map`) | yes | dev/build only | **yes** — `vite@6.4.6` (latest 6.x; depends on `esbuild ^0.25.0`) | upgrade to `vite@6`; re-run the full gate chain **incl. the ADR-0015 double-build byte-identity check**; revisit `scripts/prerender.mjs`'s `171` literal (G-05) |
| `esbuild@0.21.5` | moderate | no (via vite) | dev/build only | via vite 6 | resolved by the upgrade; verify |
| `xlsx@0.18.5` | high (prototype pollution, ReDoS) | yes | **build-time only** — `scripts/extract-hospices-ni.mjs`, `scripts/merge-hospices.mjs`; never in `src/`/`functions/` | **no** — `0.18.5` is the last npmjs release | two honest options: (a) replace with a maintained reader (`exceljs`, or convert the register to CSV/JSON once), or (b) carry as a **scoped, dated risk-accept** (build-time, pinned committed input, not served). **Recommendation: (b) now, (a) as scheduled backlog** — see G-13-4 |

**Design note on `xlsx`:** the advisory surface is parsing spreadsheet input.
The only input is the pinned, committed `data-raw/rqia-regulated-services-2026-06.xlsx`
(SHA-256 recorded in `data/README.md`). It is not user-facing and not on the
served path. A scoped risk-accept is therefore defensible; a replacement is
cleaner but touches two extractors and must re-pass the NI extract assertions.

**Effort:** S (vite upgrade + gate re-run) / M (xlsx replacement, if chosen).
**Risk:** **medium on vite 5→6** — a major can change build output; the
byte-identity gate and prerender count must be re-verified.

### 2.4 G-05 / G-06 — documentation currency

**Rule:** repo's own `docs/MAINTENANCE.md` — counts are derived, not typed;
`docs/build-log.md` is the landing record.

**Target:** no stale count literal in any doc or script; build-log current.

Stale literals (all verified 2026-12-04):

| File:line | Says | Reality |
|---|---|---|
| `docs/MAINTENANCE.md:12` | "138 shops" | **140** |
| `docs/MAINTENANCE.md:414` | "138 shops (unresolved 0)" | 140 |
| `scripts/prerender.mjs:6,267` | "171 files" / `emitted 171 files` | literal in a **script** — highest-value fix |
| `data/README.md:87` | "17 of the 140 shops" | 140 correct; re-derive the ratio sentence |

**Target shape:** a single derived-count source (a helper, or a
`build-data`-emitted counts file) that docs and the prerender log both read, so
a count is never typed twice. **Minimum viable fix:** correct the literals
**and** add a test asserting each documented count equals the derived count —
that converts doc-rot into a caught regression.

**Build-log (G-06):** `docs/build-log.md` (88 L) ends at Cycle 5 (`416d28a`,
2026-11-08). Cycles 6–10 (children's mode, mobile fix, postcodes.io, mobile
menu, shop crawl) are ledgered in `.agents/pipeline.md` but absent from the
build-log. Target: append the missing cycle entries so the build-log is the
single landing record `docs/MAINTENANCE.md` claims it is.

**Effort:** S. **Risk:** none (docs + one test).

### 2.5 G-07 — provenance pins enforced, not just recorded

**Rule:** `data/README.md` records SHA-256 for 6 browser-downloaded inputs;
house standard (supply-chain integrity). Verified: no script checks any pin.

**Target:** the script that consumes a pinned file verifies the pin before
parsing. The **pattern already exists in-repo** — `scripts/fetch-uk-land.mjs`
and `scripts/land-mask.mjs` do SHA-256 checking — so this is an extension, not
a new mechanism.

**Target shape:** a small shared `scripts/verify-pin.mjs` (hash a file, compare
to the recorded digest, exit 1 on mismatch) called at the top of each consumer
(`extract-hospices-wales.mjs`, `extract-hospices-ni.mjs`, `merge-hospices.mjs`).
Pins live in one machine-readable place (`data-raw/pins.json`) that
`data/README.md` renders from, so prose and check cannot drift. Document in
`docs/MAINTENANCE.md` that a legitimately re-fetched source must update its pin
or the build hard-fails — that is the intended behaviour.

**Effort:** S–M. **Risk:** low — additive verification; a mismatch is a hard
fail by design.

### 2.6 G-08 / G-09 / G-10 — repo hygiene and discoverability

- **G-08 `AGENTS.md`:** absent. Target: an `AGENTS.md` at repo root holding the
  durable, repo-specific knowledge any agent or dev needs — the gate chain,
  Node version, the "counts are derived" rule, the zero-network test invariant,
  the ADR index pointer, the crawl-log resume procedure, the append-only
  `shops-website.json` rule. Highest-leverage hygiene item: it is what makes the
  rest of the standard self-enforcing. (Precedent: the repo already learned this
  the hard way — a prior coder sub-session overwrote a Stage-1 artifact; the
  ledger records the restoration, `.agents/pipeline.md` Stage 5 dispatch.)
- **G-09 lint/format:** no config, no script, no recorded decision. Target: a
  **decision, recorded** — either adopt a minimal baseline (ESLint flat config +
  Prettier, wired into `npm run lint` and the CI workflow, with a baseline so
  pre-existing complaints are not noise) or record a deliberate "no linter"
  risk-accept with the reason. An unmentioned absence reads as an oversight; a
  recorded one reads as a choice.
- **G-10 discoverability:** `repositoryTopics` is `null`, `homepageUrl` empty,
  though `site-config.json` declares `siteUrl: https://hospiceinfo.pages.dev`.
  Target: set `homepageUrl`; add topics (`hospice`, `palliative-care`, `nhs`,
  `open-data`, `leaflet`, `typescript`, `cloudflare-pages`). Zero-risk metadata.

**Effort:** S each. **Risk:** none.

### 2.7 G-11 — backlog discipline

**Rule:** house standard (GitHub backlog discipline); repo's `QWEN.md`
work-list contract (one item per work-list entry).

**Target:** every open work item from this onboarding is a GitHub issue on
`TheJamLabs/HospiceInfo`, labelled per the standard schema, in a milestone,
with issue numbers recorded back into `.agents/requirements-onboarding.md`.
Today: 0 issues, 0 milestones, default labels only. **This run is the mechanism
that closes G-11** — see the github-workflow stage.

### 2.8 G-12 — memory bank currency

**Rule:** house standard (hindsight memory); repo's `.agents/hindsight.md`.

**Target:** bank `coding-agent::HospiceInfo` current with (a) the landed Cycle 10
state, (b) this onboarding run's findings, (c) the resulting backlog. The bank
exists with 6 pages, last updated 2026-11-18 — it predates nothing landed since,
but it also predates **this** assessment, and the repo's own `.agents/hindsight.md`
flags **stale bank entries** from the 2026-10-24 bugfix pipeline. Target:
reconcile the stale entries, then retain the onboarding outcome.

### 2.9 G-13 — owner decisions (recorded, not resolved by this run)

Not architecture problems; must not be silently decided here. Each becomes a
backlog issue carrying the decision request:

| id | Decision | Why it is the owner's |
|---|---|---|
| G-13-1 | Resume the shop crawl (`confirm` → `pool` → rebuild) to close 204→208 | needs a reachable network + the owner's run; `.agents/ops-cycle10.md` §7.1 |
| G-13-2 | ADR-0044 hardening candidates SEC10-01/02/07 | explicitly "Owner decision" — `.agents/ops-cycle10.md` §7.3; `.agents/security.md:341,342,347` |
| G-13-3 | Clean `shop-139`'s address before any re-crawl of foylehospice.com | owner-approved edit; re-crawling now reproduces the prose — §7.5 |
| G-13-4 | `xlsx` replacement vs scoped risk-accept | dependency-policy call with real cost either way — §2.3 |
| G-13-5 | Confirm the two Welsh Government DataMap catalog URLs | `data/README.md` records them "pending James's confirmation" |

### 2.10 G-14 — ledger truthfulness

**Target:** `.agents/pipeline.md` Cycle 10 rows 9–11 (Documentation, Hindsight
integration, Report) currently read "pending" although `docs/` and
`.agents/hindsight.md` carry the landed content and the bank was touched
2026-11-18. Target: correct the rows to match the tree, with the verification
evidence, so the ledger remains the state record it is relied on as.

**Effort:** S. **Risk:** none.

---

## 3. Dependencies and ordering

```
G-08 AGENTS.md ─────────────┐  no deps; do FIRST — it records the rules the
                            │  rest of the work is measured against
G-10 topics/homepageUrl ────┤  no deps; trivial
G-14 ledger correction ─────┘  no deps; trivial

G-05/G-06 doc counts ────────┐──► G-01 derived assertion (same "derive, don't
   build-log catch-up        │    type" principle; land together)
                             │
G-02 CI workflow ────────────┼──► must land BEFORE G-03, so the vite upgrade is
   (non-blocking audit job)  │    proven by CI, not by a local run alone
                             │
G-03 vite 5→6 (+ esbuild) ───┼──► re-run ADR-0015 double-build byte-identity;
                             │    revisit prerender's 171 literal (G-05)
G-07 pin verification ───────┤  independent; additive
G-09 lint decision ──────────┘  independent; if "adopt", wire into G-02 CI
                             │
G-13 owner decisions ────────┴──► only G-13-1 (crawl resume) changes the
                                  failing test's *data*, not its shape
```

**Recommended landing order:** G-08 → G-10 → G-14 → G-05/G-06 → G-01 → G-02 →
G-07 → G-03 → G-09 → (owner) G-13.

---

## 4. Alternatives considered

| Alternative | Why not |
|---|---|
| Fix the failing test by editing the expected count to 204 | Makes the suite green by lying. The 204 is a real, documented, risk-accepted seam (`.agents/qa.md:424`); the test is correctly reporting it. |
| Skip or annotate the failing test instead of deriving the assertion | Hides the drift permanently. Deriving keeps the check and removes the hand-maintained literal — better on both axes. |
| Block CI on `npm audit --audit-level=high` from day one | Reds the workflow immediately on G-03/G-04, so the gate gets ignored. Land non-blocking, flip after the upgrades. |
| Replace `xlsx` as part of the onboarding | Build-time-only, input is a pinned committed file, replacement touches two extractors. Record the risk-accept, schedule the replacement. |
| Adopt ESLint+Prettier silently | A linter on an un-linted codebase produces a large diff of pre-existing complaints — noise, not signal. Decide explicitly; if adopted, adopt with a baseline. |
| Treat the 14 gaps as one "tech debt" epic | Different owners (code vs owner-decision vs metadata) and risk profiles. One issue per item is the repo's own `QWEN.md` contract. |
| Overwrite the existing `.agents/research.md` / `architecture.md` with this run's content | The repo's convention is cycle-suffixed, append-only artifacts, and the ledger records a prior overwrite incident that had to be restored. This run writes `*-onboarding.md` and appends to `pipeline.md`. |

---

## 5. Risks of the target state

1. **vite 5→6 is the only medium-risk item.** It can alter build output; the
   ADR-0015 double-build byte-identity gate and the prerender page count must be
   re-verified, and `scripts/prerender.mjs`'s `171` literal revisited (already
   stale-adjacent per G-05).
2. **CI on a repo with no `engines` field** can drift from the developer's Node
   version. Pin explicitly (24) and record in `AGENTS.md`.
3. **Pin verification (G-07) turns a documentation promise into a hard build
   fail.** Intended, but a legitimately re-fetched source file will break the
   build until its pin is updated — document that in `docs/MAINTENANCE.md` as
   part of the change.
4. **Backlog volume.** 14 gaps + 5 owner decisions is a real backlog for a
   solo-maintained repo. Milestone grouping (not one mega-milestone) keeps it
   tractable.
5. **G-01's two halves can desynchronise.** If the assertion is derived but the
   crawl is never resumed, the suite stays red with a *correct* failure. That is
   the honest state; the backlog must keep G-13-1 visible so the red is not
   mistaken for a new regression.

---

## 6. What this run does NOT change

No production code, no commits, no deploys. The only writes are `.agents/`
artifacts (cycle-suffixed, append-only), the Hindsight bank, and GitHub backlog
objects.