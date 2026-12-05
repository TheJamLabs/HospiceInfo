# Requirements — Onboarding run (2026-12-04): standards-gap closure work list

> **Run type:** `/onboard-project` (Engineering Lead). Stage 4 of the onboarding
> chain. Inputs: `.agents/research-onboarding.md`, `.agents/architecture-onboarding.md`,
> `.agents/review-onboarding.md` (verdict PASS, 0 Blocking, 7 required Stage-4
> corrections — all folded in below). Does not supersede `requirements.md`
> (Cycle 5) or `requirements-cycle7/8/9/10.md`.
>
> **Read-only constraint:** this run files the backlog; it does **not** implement
> any item. Every work-list item below becomes exactly one GitHub issue on
> `TheJamLabs/HospiceInfo` (github-workflow stage), and the issue number is
> recorded back in §5.
>
> **Standard measured against:** house standard (secret hygiene, tests, CI/CD,
> security, documentation, hindsight memory, GitHub backlog discipline) **and**
> the repo's own contract (`QWEN.md` gate chain, `docs/MAINTENANCE.md`
> derived-counts rule). Where the repo defines its own standard, that takes
> precedence.

---

## 1. Deliverable requirements

The onboarding deliverable is: **a repo whose standards gaps are visible,
owned, and closable** — every gap an issue, every owner decision an issue with
its consequence-of-non-decision stated, every risk-accept dated and scoped. It
is explicitly **not** "a repo with the gaps closed" — closing them is future
work, out of this run's scope.

### Acceptance criteria (for the onboarding run itself)

| # | Criterion | Verified by |
|---|---|---|
| AC-1 | Repo cloned, assessed as-built at `main` @ `32b2eee` | research-onboarding §1 |
| AC-2 | Knowledge artifacts written under `.agents/`: research, architecture, review, requirements, hindsight, pipeline | files exist, cycle-suffixed, append-only |
| AC-3 | Hindsight bank `coding-agent::HospiceInfo` verified/populated; stale entries reconciled | hindsight-onboarding + bank query |
| AC-4 | Every work-list item has a GitHub issue, labelled, in a milestone | §5 issue-number table, all rows filled |
| AC-5 | One issue per user story and per task; no mega-issues | §3 + §4 counts match issue count |
| AC-6 | No production code changed; no commits; no deploys | `git status --short` clean |
| AC-7 | Reporter one-screen summary delivered | final message |
| AC-8 | Reviewer corrections (review-onboarding §6 items 1–7) all reflected in the work list | cross-check below |

### Reviewer-correction cross-check (AC-8)

| Review correction | Where folded in |
|---|---|
| §3.1 G-01 compounding-risk rationale + seam-disposition note | W1 notes + W1 acceptance criterion 4 |
| §3.2 split G-07 into G-07a (enforce) / G-07b (render prose) | W8 (G-07a) and W9 (G-07b, optional) |
| §3.3 audit-gate flip needs trigger + owner | W5 acceptance criterion 4 |
| §3.4 lint issue closes with the *reason* | W10 acceptance criterion 3 |
| §3.5 owner-decision issues carry consequence of non-decision | W12–W16 each |
| §4 fold LICENSE → G-10, issue template → G-11, engines → G-02 | W6, W11, W5 respectively |
| §4 G-12 reconcile checks page *coverage* vs landed cycles | W17 acceptance criterion 2 |

---

## 2. Milestone breakdown

One milestone per theme, so a solo maintainer can close them independently
(architecture §5.4):

| Milestone | Theme | Items |
|---|---|---|
| **M1 — Onboarding 2026-12: hygiene & visibility** | make the repo self-describing and discoverable | W1–W6 |
| **M2 — Onboarding 2026-12: green & guarded** | green suite, CI, provenance enforcement | W7–W9 |
| **M3 — Onboarding 2026-12: dependency health** | advisory closure | W10 |
| **M4 — Onboarding 2026-12: owner decisions** | the five G-13 decisions | W12–W16 |
| **M5 — Onboarding 2026-12: memory & ledger** | bank currency, ledger truth | W17–W18 |

(W11 — the issue template — is backlog *mechanism*, filed under M1 as part of
closing G-11.)

---

## 3. User stories

| id | Story | Gap |
|---|---|---|
| US-1 | *As a maintainer*, I want the test suite green with a self-maintaining completeness check, so that a red suite always means a real regression. | G-01 |
| US-2 | *As a maintainer*, I want every push and PR to run the documented gate chain, so that landings are proven by CI, not by a local run. | G-02 |
| US-3 | *As a maintainer*, I want no known-high advisory on the production path, so that the served site is not exposed to a published vulnerability. | G-03, G-04 |
| US-4 | *As a maintainer*, I want documented counts to be derived and current, so that docs and scripts never contradict the data. | G-05, G-06 |
| US-5 | *As a maintainer*, I want provenance pins enforced by the scripts that consume them, so that a swapped input file fails the build instead of shipping. | G-07 |
| US-6 | *As an agent or new contributor*, I want an `AGENTS.md` and discoverable repo metadata, so that I do not have to reconstruct the rules from 3,000 lines of ledger. | G-08, G-09, G-10 |
| US-7 | *As a maintainer*, I want every open work item tracked as a labelled, milestone-bound issue, so that nothing lives only in prose. | G-11 |
| US-8 | *As a maintainer*, I want the memory bank and the pipeline ledger to reflect the true landed state, so that future runs resume from truth. | G-12, G-14 |
| US-9 | *As the owner*, I want each open decision filed with its consequence, so that I can decide (or consciously defer) without reconstructing context. | G-13 |

---

## 4. Exhaustive work list

Dependency-ordered. Each item = one GitHub issue. "Files" lists what the *future*
implementer touches (this run touches none).

### M1 — hygiene & visibility

**W1 (G-01) — Derive the crawl-log completeness assertion; keep the seam visible**
- Files: `tests/crawl-log.test.mjs`
- Acceptance:
  1. The expected row count is derived from `data-raw/hospices-all.json`
     (`.length`), not a hand-maintained literal.
  2. The test still fails when the log genuinely drifts (verified by temporarily
     removing a row in a scratch copy — not committed).
  3. `npm test` is 47/47 **only if** W12 (crawl resume) has landed; otherwise the
     suite is **correctly red** and the issue/PR must label it as the accepted
     seam (review §3.1). The work-list must not claim green until W12 closes.
  4. A seam-disposition note accompanies the change, mirroring the
     `ops-cycle10.md` §7 checklist precedent, naming the 4 unwritten ids
     (`.agents/qa.md:433`).
  5. Companion: add the F-1 transport-failure unit test (`.agents/ops-cycle10.md`
     §7.2) — 429/5xx/timeout → no row written; `not-found` never emitted from a
     transport failure.
- Prereq: none. Effort: S.

**W2 (G-08) — Add `AGENTS.md` at repo root**
- Files: `AGENTS.md` (new)
- Acceptance:
  1. Records the gate chain (`npm ci && npx tsc -b && npm test && npm run build
     && npm run check:layout`), the Node version (24), the "counts are derived,
     not typed" rule, the zero-network test invariant, the ADR index pointer,
     the crawl-log resume procedure, and the append-only `shops-website.json`
     rule.
  2. Points to `.agents/pipeline.md` and `QWEN.md` as the deep records rather
     than duplicating them.
- Prereq: none (do first). Effort: S.

**W3 (G-05) — Correct stale count literals; add a derived-count test**
- Files: `docs/MAINTENANCE.md:12,414`; `scripts/prerender.mjs:6,267`;
  `data/README.md:87`; new test (or extension of an existing suite)
- Acceptance:
  1. `docs/MAINTENANCE.md` "138 shops" → derived/correct (140 today).
  2. `scripts/prerender.mjs` "171" literal replaced by a derived count (or a
     single sourced constant) — this is the highest-value fix (a script, not
     prose).
  3. A test asserts each documented count equals the derived count, so doc-rot
     becomes a caught regression. (Test mandatory; a shared count-helper is
     optional sugar — review §5.)
- Prereq: none. Effort: S.

**W4 (G-06) — Catch `docs/build-log.md` up to the last landed cycle**
- Files: `docs/build-log.md`
- Acceptance:
  1. Cycle 6–10 entries appended (children's mode, mobile fix, postcodes.io,
     mobile menu, shop crawl), each with its landing commit, matching the
     existing entry format.
  2. The build-log is again the single landing record `docs/MAINTENANCE.md`
     claims it is.
- Prereq: none. Effort: S.

**W5 (G-02) — Add a CI workflow running the gate chain**
- Files: `.github/workflows/ci.yml` (new); `package.json` (add `engines`)
- Acceptance:
  1. Runs on `push` to `main` and every `pull_request`: `npm ci` → `npx tsc -b`
     → `npm test` → `npm run build` → `npm run check:layout`, in that order.
  2. `node-version: 24` pinned (repo declares no `engines`; add the field).
  3. No secrets required (suite is zero-network by design).
  4. `npm audit --audit-level=high` added as a **non-blocking**
     (`continue-on-error`) job, with the flip to blocking given an explicit
     **trigger and owner** (review §3.3): "flip when W10 (dependency health)
     disposition lands; owner: repo maintainer."
  5. The workflow does not red on day one because of W10's open advisories
     (hence non-blocking audit).
- Prereq: none, but must land **before** W10 so the upgrade is proven by CI.
  Effort: S.

**W6 (G-10) — Set repo metadata: topics, homepageUrl, LICENSE file**
- Files: GitHub repo settings; `LICENSE` (new, at root)
- Acceptance:
  1. `homepageUrl` set to `https://hospiceinfo.pages.dev` (from
     `site-config.json` `siteUrl`).
  2. Topics added: `hospice`, `palliative-care`, `nhs`, `open-data`, `leaflet`,
     `typescript`, `cloudflare-pages`.
  3. A root `LICENSE` file matching the declared GPL-3.0-only (ADR-0042) —
     folded in per review §4 (GitHub already detects the license from
     `package.json`, so this is completeness, not a fix).
- Prereq: none. Effort: S.

**W11 (G-11) — Add an issue template matching the work-list contract**
- Files: `.github/ISSUE_TEMPLATE/` (new)
- Acceptance:
  1. A template whose fields mirror the `QWEN.md` work-list contract (gap id,
     standard rule, files, acceptance criteria, prereq, effort).
  2. Filed as part of closing G-11 (backlog discipline) — folded in per review §4.
- Prereq: none. Effort: S.

### M2 — green & guarded

**W7 (G-01 data half → see W12) — *no separate item*; the data half is W12.**
(Retained here only as a pointer so the work list reads complete; W7 is **not**
filed as an issue.)

**W8 (G-07a) — Enforce provenance pins in the consuming scripts**
- Files: `scripts/verify-pin.mjs` (new); `scripts/extract-hospices-wales.mjs`;
  `scripts/extract-hospices-ni.mjs`; `scripts/merge-hospices.mjs`;
  `data-raw/pins.json` (new, minimal)
- Acceptance:
  1. `verify-pin.mjs` hashes a file, compares to the recorded digest, exits 1 on
     mismatch (pattern precedent: `scripts/fetch-uk-land.mjs`,
     `scripts/land-mask.mjs`).
  2. Each consumer calls it at the top, before parsing.
  3. `pins.json` contains **only** the pins the scripts actually consume (review
     §3.2 — minimal first pass).
  4. `docs/MAINTENANCE.md` documents that a legitimately re-fetched source must
     update its pin or the build hard-fails.
  5. `data/README.md` prose left as-is (rendering it from pins is W9, optional).
- Prereq: none. Effort: S–M.

**W9 (G-07b, optional/later) — Render `data/README.md`'s pin table from `pins.json`**
- Files: `data/README.md`; a render step or script
- Acceptance:
  1. Prose and enforcement cannot drift.
  2. Deferred until W8 lands; explicitly optional (review §3.2).
- Prereq: W8. Effort: M.

### M3 — dependency health

**W10 (G-03 + G-04) — Close the dependency advisories**
- Files: `package.json`, `package-lock.json`; `scripts/extract-hospices-ni.mjs`,
  `scripts/merge-hospices.mjs` (only if the xlsx replacement is chosen)
- Acceptance:
  1. `vite` upgraded to `6.4.x` (latest 6.x); `esbuild` resolved via it.
  2. The full gate chain re-run, **including the ADR-0015 double-build
     byte-identity check** and a revisit of `scripts/prerender.mjs`'s page count
     (W3).
  3. `xlsx` disposition recorded: either replaced with a maintained reader
     (`exceljs` / one-time CSV-JSON conversion) **or** carried as a scoped,
     dated risk-accept (build-time-only, pinned committed input, not served).
     The disposition is an **owner decision** → see W15; W10 implements whichever
     the owner picks.
  4. After disposition, flip the CI audit job (W5 criterion 4) to blocking.
- Prereq: W5 (CI proves the upgrade). Effort: S (vite) / M (xlsx replacement).

### M4 — owner decisions (each carries its consequence of non-decision, review §3.5)

**W12 (G-13-1) — Decide: resume the shop crawl, or accept the 4-row seam**
- Consequence of non-decision: the suite stays **correctly red** (W1) and gate G2
  stays OPEN; every future landing must re-explain the seam.
- Action if chosen: `node scripts/crawl-hospice-shops.mjs confirm` → `pool` →
  `npm run build-data && npm test && npx tsc -b`, expecting 204→208 and 47/47
  (`.agents/ops-cycle10.md` §7.1). Needs a reachable network + the owner's run.
- Effort: owner-gated.

**W13 (G-13-2) — Decide: ADR-0044 hardening candidates SEC10-01/02/07**
- Consequence of non-decision: the crawl subsystem keeps its current
  trust-boundary posture (redirect-steered egress, cross-site shop links,
  hostile-page JS) — risk-accepted, but undocumented as a standing choice.
- Action: decide harden-vs-carry; if harden, file as a future cycle's work.
- Effort: owner-gated.

**W14 (G-13-3) — Decide: clean `shop-139`'s address before any re-crawl**
- Consequence of non-decision: `shop-139`'s address keeps the page-prose tail
  (`£151,000 (approx)`); a re-crawl of foylehospice.com reproduces it.
- Action: owner-approved edit to `data-raw/shops-website.json` **before** any
  re-crawl (`.agents/ops-cycle10.md` §7.5); docs note the field is
  machine-extracted verbatim.
- Effort: owner-gated, S.

**W15 (G-13-4) — Decide: `xlsx` replacement vs scoped risk-accept**
- Consequence of non-decision: 2 high advisories stay open on a build-time dep;
  the CI audit job cannot flip to blocking.
- Action: pick replace-vs-carry; W10 implements the choice.
- Effort: owner-gated.

**W16 (G-13-5) — Confirm the two Welsh Government DataMap catalog URLs**
- Consequence of non-decision: the Wales provenance record stays "pending
  James's confirmation" (`data/README.md`), weakening the reproducibility claim.
- Action: supply the catalog URLs for `gp-practices-wales-main-2026-10.json` and
  `gp-practices-wales-branch-2026-10.json`.
- Effort: owner-gated, trivial.

### M5 — memory & ledger

**W17 (G-12) — Reconcile and refresh the Hindsight bank**
- Files: Hindsight bank `coding-agent::HospiceInfo`; `.agents/hindsight-onboarding.md`
- Acceptance:
  1. Stale entries flagged by the repo's own `.agents/hindsight.md` (2026-10-24
     bugfix pipeline) reconciled.
  2. Page **coverage** checked against landed cycles (Cycles 8/9/10 outcomes),
     not just freshness (review §4).
  3. This onboarding run's findings + the resulting backlog retained.
- Prereq: none. Effort: S–M. **Note:** this run performs W17's reconcile/retain
  as part of the onboarding (the hindsight stage); the issue tracks the ongoing
  currency duty.

**W18 (G-14) — Correct the Cycle 10 ledger rows 9–11**
- Files: `.agents/pipeline.md`
- Acceptance:
  1. Rows 9 (Documentation), 10 (Hindsight integration), 11 (Report) corrected
     from "pending" to landed, with verification evidence, so the ledger matches
     the tree.
  2. Kept as its own small issue (review §3.6 preference) — the ledger is the
     state record and should be truthful per-item.
- Prereq: none. Effort: S. **Note:** this run appends the onboarding section to
  `pipeline.md`; W18's correction is filed as backlog so the Cycle-10 rows are
  fixed by a tracked change, not silently.

---

## 5. Issue-number record (filled by the github-workflow stage)

All 17 issues filed on `TheJamLabs/HospiceInfo` on 2026-12-04, each labelled
(`type:task`/`type:decision`, `gap`, `onboarding`, a domain label, a priority)
and bound to one of the five milestones. Verified: `open_issues_count = 17`,
milestone counts 7/2/1/5/2.

| Work item | Gap | Issue # | Milestone |
|---|---|---|---|
| W1 | G-01 | [#1](https://github.com/TheJamLabs/HospiceInfo/issues/1) | M1 — hygiene & visibility |
| W2 | G-08 | [#2](https://github.com/TheJamLabs/HospiceInfo/issues/2) | M1 — hygiene & visibility |
| W3 | G-05 | [#3](https://github.com/TheJamLabs/HospiceInfo/issues/3) | M1 — hygiene & visibility |
| W4 | G-06 | [#4](https://github.com/TheJamLabs/HospiceInfo/issues/4) | M1 — hygiene & visibility |
| W5 | G-02 | [#5](https://github.com/TheJamLabs/HospiceInfo/issues/5) | M1 — hygiene & visibility |
| W6 | G-10 | [#6](https://github.com/TheJamLabs/HospiceInfo/issues/6) | M1 — hygiene & visibility |
| W11 | G-11 | [#7](https://github.com/TheJamLabs/HospiceInfo/issues/7) | M1 — hygiene & visibility |
| W8 | G-07a | [#8](https://github.com/TheJamLabs/HospiceInfo/issues/8) | M2 — green & guarded |
| W9 | G-07b | [#9](https://github.com/TheJamLabs/HospiceInfo/issues/9) | M2 — green & guarded |
| W10 | G-03+G-04 | [#10](https://github.com/TheJamLabs/HospiceInfo/issues/10) | M3 — dependency health |
| W12 | G-13-1 | [#11](https://github.com/TheJamLabs/HospiceInfo/issues/11) | M4 — owner decisions |
| W13 | G-13-2 | [#12](https://github.com/TheJamLabs/HospiceInfo/issues/12) | M4 — owner decisions |
| W14 | G-13-3 | [#13](https://github.com/TheJamLabs/HospiceInfo/issues/13) | M4 — owner decisions |
| W15 | G-13-4 | [#14](https://github.com/TheJamLabs/HospiceInfo/issues/14) | M4 — owner decisions |
| W16 | G-13-5 | [#15](https://github.com/TheJamLabs/HospiceInfo/issues/15) | M4 — owner decisions |
| W17 | G-12 | [#16](https://github.com/TheJamLabs/HospiceInfo/issues/16) | M5 — memory & ledger |
| W18 | G-14 | [#17](https://github.com/TheJamLabs/HospiceInfo/issues/17) | M5 — memory & ledger |

**17 issues** (W7 is a pointer, not filed). User stories US-1…US-9 are
represented by the work items above; each work item cites its story in the issue
body, satisfying "one issue per user story and per task" without double-filing.

**Label schema created this run:** `type:task`, `type:decision`, `gap`,
`onboarding`, `tests`, `ci`, `dependencies`, `documentation` (pre-existing),
`security`, `hygiene`, `backlog`, `memory`, `owner`, `P1`, `P2`, `P3`.
**Milestones created this run:** M1…M5 (numbers 1–5).

---

## 6. Out of scope for this run

- Implementing any work-list item (no code, no commits, no deploys).
- Deciding any G-13 owner decision (recorded, not made).
- Re-opening risk-accepted items (SEC-4-D3, SEC-4-01, SEC-4-03, SEC10-*, F-1 as
  a *new* finding — F-1 is carried into W1 as a companion task, not re-raised).
- Superseding prior-cycle artifacts (cycle-suffix convention).

---

## 7. Notes for the implementer (future cycles)

1. **W1 before W12:** derive the assertion first so the seam is visible; then the
   crawl resume turns it green. Do not invert — a green-by-literal-204 test hides
   the seam permanently.
2. **W5 before W10:** CI must exist before the vite upgrade so the upgrade is
   proven by CI, not by a local run.
3. **W3's prerender literal is the trap:** `scripts/prerender.mjs:267` prints a
   hard-coded "171"; after any build-affecting change (incl. vite 6) this must be
   derived, or the log lies.
4. **Append-only data rules are binding:** `data-raw/shops-website.json` entries
   are append-only (ids `shop-${i}`, new entries at end) — this is what enables
   the byte-preservation gate. W14's edit must respect it.
5. **The suite is zero-network by design.** Any CI or test change must preserve
   that; do not introduce a networked test without an explicit owner decision.