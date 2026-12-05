# Review — Onboarding run (2026-12-04): challenge to research + architecture

> **Run type:** `/onboard-project` (Engineering Lead). Stage 3 of the onboarding
> chain. Read-only on the codebase. Challenges
> `.agents/research-onboarding.md` and `.agents/architecture-onboarding.md`
> against the repo's own contract and the house standard. Does not supersede
> `review.md` (Cycle 7) or `review-cycle7/8/9/10.md`.

---

## Verdict: **PASS** — 0 Blocking, 4 risk-accepted, 2 corrections required before Stage 4

The gap audit is sound and every finding is evidence-backed. Two items need a
correction in the work-list (not a rework loop — both are Stage-4 content
fixes), and four items are risk-accepted as stated.

---

## 1. What was checked

| Check | Method | Result |
|---|---|---|
| Every gap cites real evidence | re-ran the cited commands / re-read the cited files | all 14 confirmed |
| The failing test is genuinely a documented seam, not a regression | `.agents/qa.md:424,433,446`; `.agents/ops-cycle10.md` §7.1; re-counted log entries | confirmed — 204 entries, 4 named ids missing |
| Severity ordering is defensible | cross-checked against `QWEN.md` gate chain + house standard | confirmed, with one challenge (§3.1) |
| No gap duplicates an existing risk-accepted item | diffed against `.agents/security.md`, `.agents/qa.md`, `.agents/ops-cycle10.md` carry-forwards | clean — F-1 and SEC10-* correctly folded in, not re-raised |
| Target states are minimal | each tested against "could a smaller change close the gap?" | one over-reach found (§3.2) |
| Ordering dependencies are real | traced G-02→G-03 and G-05→G-01 | confirmed |

---

## 2. Confirmations (challenges that failed to break the assessment)

1. **G-01's split is correct.** Separating the *assertion shape* (derive it —
   code fix, S effort) from the *data gap* (204→208 — owner-gated crawl resume)
   is the right call. Merging them would either block the test fix on the owner
   or paper over the seam. The architecture's insistence that the rewrite "must
   not silently paper over (b)" is the right constraint.
2. **G-03's vite-5→6 medium risk is correctly rated.** A major version bump on
   the bundler can change emitted asset hashes; the ADR-0015 double-build
   byte-identity gate is the real protection and the architecture routes the
   re-verification through it. Not over-cautious.
3. **G-04's scoped risk-accept is defensible.** `xlsx` is build-time-only
   against a pinned, committed input that is never served. The recommendation
   (carry now, schedule replacement) matches the repo's own precedent of
   recording scoped risk-accepts rather than forcing churn.
4. **The cycle-suffix / append-only artifact convention is correctly applied.**
   The ledger records a prior coder sub-session overwriting `research-cycle10.md`
   and the lead restoring it. Writing `*-onboarding.md` and appending to
   `pipeline.md` is the right response to a documented incident, not
   over-caution.

---

## 3. Challenges that landed

### 3.1 CORRECTION REQUIRED — G-01 severity is understated as "High (suite red)"

The research rates G-01 High because "suite red blocks every future landing
gate." That is true but incomplete, and it understates the *compounding* risk:

- The repo's landing gate (`docs/MAINTENANCE.md` procedure 1) requires
  `npm test` green. With the suite red at HEAD, **every** future cycle either
  (a) fails its own gate, or (b) — the realistic failure mode — learns to
  tolerate a known-red suite, at which point the gate is dead and *new*
  regressions stop being caught.
- The architecture's own Risk §5.5 names this ("the honest state") but the
  research does not carry it into the severity rationale.

**Required correction for Stage 4:** G-01's issue must state that the derived
assertion is what *keeps the gate alive*, and that landing G-01(a) without
G-13-1 leaves a **correctly-red** suite that must be visibly labelled as an
accepted seam — otherwise the next agent reads red as regression. The work-list
must pair G-01(a) with an explicit "seam disposition" note, mirroring the
ops-cycle10 §7 checklist precedent.

### 3.2 CORRECTION REQUIRED — G-07's `pins.json` single-source is over-reach for a first pass

The architecture proposes moving all 6 SHA-256 pins into a machine-readable
`data-raw/pins.json` that `data/README.md` renders from. That is the right
*end* state, but it is a larger change than the gap needs: it touches
`data/README.md`'s prose structure (which is currently hand-maintained and
genuinely good) and introduces a render step.

**Required correction for Stage 4:** split G-07 into:
- **G-07a (first pass, S):** add `scripts/verify-pin.mjs` + call it in the three
  consumer extractors, reading the digest from a small `data-raw/pins.json`
  containing **only** the pins the scripts actually consume. Leave
  `data/README.md` prose as-is.
- **G-07b (later, M, optional):** make `data/README.md` render its pin table
  from `pins.json` so prose and check cannot drift.

This keeps the first pass minimal and additive, and defers the prose-restructure
that has no enforcement value of its own.

### 3.3 RISK-ACCEPTED — G-02's non-blocking audit job

Agreed as designed, but accept the residual: a non-blocking audit job that is
never flipped stays non-blocking forever unless something reminds anyone. The
work-list must give the flip a **trigger and an owner** (e.g. "flip to blocking
when G-03 and G-04 disposition both land; owner: repo maintainer"), not just a
TODO.

### 3.4 RISK-ACCEPTED — G-09 lint decision may be "no linter"

The architecture correctly refuses to decide. Accept that the recorded outcome
may legitimately be "no linter, here's why." The risk is that a future agent
reads the absence as an oversight and adds one anyway; the recorded decision is
the mitigation, so the issue must close with the *reason*, not just the choice.

### 3.5 RISK-ACCEPTED — G-13 owner decisions have no deadline

Five owner decisions are recorded with no due date. For a solo-maintained repo
that is acceptable, but the backlog issues must each carry the **consequence of
non-decision** (what stays broken / red / unenforced if the owner never answers),
so the backlog self-documents its own staleness.

### 3.6 RISK-ACCEPTED — G-14 ledger correction is low-value but cheap

Correcting Cycle 10 rows 9–11 from "pending" to landed is bookkeeping, not
engineering. Accept as a trivial task bundled with the onboarding closeout
rather than a standalone issue, **if** the github-workflow stage can attach it
to the onboarding milestone without inflating the issue count. (Reviewer
preference: keep it as its own small issue — the ledger is the state record and
should be truthful per-item.)

---

## 4. Missed gaps? (challenge: did the audit under-count?)

Checked for gaps the research did not raise:

| Candidate | Verdict |
|---|---|
| No `LICENSE` file at root despite GPL-3.0-only in `package.json` + ADR-0042 | **Real but minor.** GitHub's license detection reads `package.json`'s `license` field, so discoverability is not actually broken. Fold into G-10 (repo metadata) as a sub-item rather than a new gap. |
| No issue/PR templates in `.github/` | **Real.** Without templates, backlog issues drift in shape. Fold into G-11 (backlog discipline) — the github-workflow stage should add an issue template matching the work-list contract. |
| `functions/` is outside `tsc -b` by design (`tests/handler.test.mjs` header says so) | **Not a gap.** It is a deliberate, documented design choice with the test suite as the function-side check. Do not raise. |
| No `engines` field in `package.json` | **Real but folded.** Already covered by G-02's Node-pin constraint; record the `engines` field as part of the CI task. |
| Bank has no page for Cycles 8/9/10 outcomes specifically | **Covered by G-12.** The reconcile step must check page coverage against landed cycles, not just freshness. |

**Conclusion:** no *new* gap rises to its own id. Three fold into existing gaps
(G-10, G-11, G-02) as sub-items in Stage 4.

---

## 5. Over-engineering check

| Proposal | Verdict |
|---|---|
| Derived-count helper + test for G-05 | **Right-sized.** The test is the enforcement; the helper is optional sugar. Stage 4 should make the *test* mandatory and the helper optional. |
| `verify-pin.mjs` shared module | **Right-sized** after the §3.2 split. |
| CI with 5 sequential steps | **Right-sized.** It mirrors the repo's own documented gate chain; no invented steps. |
| vite 6 upgrade | **Right-sized but gated.** Must be proven by the byte-identity gate, not assumed. |
| xlsx replacement | **Correctly deferred.** Replacing it inside an onboarding run would conflate assessment with a real change. |
| One issue per gap | **Right-sized.** Matches `QWEN.md`; the reviewer's only adjustment is folding 3 sub-items rather than minting 3 new ids. |

---

## 6. Required actions before Stage 4 (product-manager)

1. **G-01:** carry the compounding-risk rationale (§3.1); pair the assertion
   rewrite with an explicit seam-disposition note; keep the F-1 transport test
   as a companion task.
2. **G-07:** split into G-07a (enforce, minimal) and G-07b (render prose from
   pins, optional/later) per §3.2.
3. **G-02:** give the audit-gate flip a trigger + owner (§3.3); add the
   `engines` field to the CI task.
4. **G-09:** the issue must close with the *reason*, not just the choice (§3.4).
5. **G-13:** each owner-decision issue carries the consequence of non-decision
   (§3.5).
6. **Fold** the three missed sub-items: `LICENSE` file → G-10; issue template →
   G-11; `engines` field → G-02 (§4).
7. **G-12:** the reconcile step must check page *coverage* against landed
   cycles, not just freshness (§4).

None of these require an Architect rework loop — they are Stage-4 content
corrections. **No rework round consumed.**

---

## 7. Verification log (read-only, this pass)

| # | Check | Result |
|---|---|---|
| 1 | Re-read `.agents/qa.md:424,433,446` | G2 OPEN, 4 named ids, PASS 0 Blocking — confirmed |
| 2 | Re-read `.agents/ops-cycle10.md` §7 | 6 carry-forward items — confirmed |
| 3 | Re-read `.agents/security.md:341-352` | SEC10-01/02/07 owner-decision hardening — confirmed |
| 4 | Re-count `shop-crawl-log.json` entries | 204 — confirmed |
| 5 | Re-count `shops-website.json` entries | 140 — confirmed |
| 6 | `grep -rn "4400D055" scripts/` | 0 hits — pins unenforced, confirmed |
| 7 | `ls .github` | absent — confirmed (no workflows, no templates) |
| 8 | `ls LICENSE` | absent — confirmed (GPL declared in package.json + ADR-0042 only) |
| 9 | `grep engines package.json` | absent — confirmed |
| 10 | `git status --short` | clean — reviewer modified nothing |