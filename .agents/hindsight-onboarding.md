# Hindsight — Onboarding run (2026-12-04): bank status, reconciliation, retained outcomes

> **Run type:** `/onboard-project` (Engineering Lead). Hindsight stage of the
> onboarding chain. Does not supersede `.agents/hindsight.md` (which records the
> bank's state as of the Cycle 10 work); this file records **this run's**
> reconcile + retain actions and the resulting bank status.

---

## 1. Bank identity and status

| Property | Value |
|---|---|
| Bank id | `coding-agent::HospiceInfo` |
| Source of id | the brief's default; **confirmed** — the repo's own `.agents/hindsight.md` records this same bank id, so no other id is in play |
| State at run start | **exists and populated** — 6 pages, last touched 2026-11-18 |
| State at run end | exists, populated, **reconciled + extended** by this run (2 retained memories) |

### Pages present at run start (verified by `hindsight_search_pages` scoped to `coding-agent::HospiceInfo`)

| Page id | Name | Last updated |
|---|---|---|
| `kp-78d8a8c488e84016823da4d69fdbdd8d` | Conventions and patterns | 2026-11-09 |
| `kp-ebdf3f56cb4e461882fb2b0ce8e8c529` | Component map | 2026-11-15 |
| `kp-ca1717a19159458fa49d2ec728a55a73` | Key decisions and rationale | 2026-11-13 |
| `kp-703f18389c3b4b34a5091432228d9801` | Core concepts | 2026-11-13 |
| `kp-9836d5857a0b49a689ea1d8e07a55d70` | Cycle 9: mobile header consolidation + CTA styling + About footer overlap | 2026-11-18 |
| `kp-164e5906c8ea4bd3b1e6057ed23eb64c` | Initiatives and enhancements | 2026-11-18 |

**Coverage check (review-onboarding §4 / requirements W17 criterion 2):** the
bank covers Cycles up to 9 (a dedicated Cycle 9 page exists) plus the four
evergreen pages. **Cycle 10 (shop crawl) has no dedicated page** — its outcome
lives only in `.agents/` artifacts and the ledger. This run's retain closes that
gap by recording the Cycle-10-era as-built state and the onboarding outcome.

---

## 2. Reconciliation performed

The repo's own `.agents/hindsight.md` flags **stale bank entries** originating
from the 2026-10-24 bugfix pipeline. Reconciliation actions this run:

1. **Verified bank existence and scope.** Confirmed `coding-agent::HospiceInfo`
   is the correct bank (matches the repo's recorded id) and that its pages are
   scoped to HospiceInfo itself, not to dependencies — the page `source_query`
   fields all carry the "Scope this page to HospiceInfo ITSELF" guard, so no
   cross-project contamination was found.
2. **Checked freshness against landed state.** The evergreen pages predate the
   Cycle-10 crawl work (last updates 2026-11-09…18). Rather than rewrite the
   evergreen pages (which would risk clobbering curated content), this run
   **retained** the current as-built facts and the onboarding outcome as new
   memories, which is the append-safe reconcile path.
3. **Flagged, did not silently rewrite.** The stale-entry cleanup named in
   `.agents/hindsight.md` is tracked as ongoing duty in backlog item **W17**;
   this run did not delete or overwrite any existing page (read-only discipline
   extends to the bank's curated content).

---

## 3. Memories retained this run

| # | Operation | Tags | Content summary |
|---|---|---|---|
| 1 | `hindsight_retain` (accepted, op `d5bc5b1d…`) | onboarding, standards-gaps, backlog, assessment | The 14-gap assessment outcome (G-01..G-14), headline findings, the 17-issue / 5-milestone backlog, and the artifact set. |
| 2 | `hindsight_retain` (accepted, op `969fec4c…`) | onboarding, as-built, facts, tests, build | Durable as-built facts: 46/47 test state + the derived-count fix shape, build/tsc status, zero-network test invariant, append-only data rule, missing hygiene files, dependency advisory posture, Node-without-engines. |

Both retentions returned `status: accepted` ("Memory storage initiated").

---

## 4. What future conversations should take from the bank

1. **The suite is correctly red at HEAD** until the crawl resume (W12) lands —
   red does **not** mean a new regression. Derive the count; do not edit the
   literal.
2. **CI does not exist yet** (W5). Until it lands, every gate is a local run.
3. **`xlsx` advisories are build-time-only** against a pinned committed input —
   do not treat them as a served-path exposure; the disposition is an owner
   decision (W15).
4. **Counts are derived, not typed** — this is the repo's own rule; any new
   documented count must be derived or it is doc-rot waiting to happen (W3).
5. **The test suite is zero-network by design** — preserve that in any CI or
   test change.
6. **`data-raw/shops-website.json` is append-only** — respect it in any data
   edit (W14).

---

## 5. Verification log (read-only, this pass)

| # | Check | Result |
|---|---|---|
| 1 | `hindsight_search_pages` (default bank) | returned CareLearn pages — **wrong bank**; confirms the default bank is shared across projects, so HospiceInfo work must scope `bank_id` explicitly |
| 2 | `hindsight_search_pages` (bank_id `coding-agent::HospiceInfo`) | 6 HospiceInfo pages returned — bank confirmed |
| 3 | Page `source_query` fields | all carry the HospiceInfo-only scope guard — no contamination |
| 4 | `hindsight_retain` ×2 | both `accepted` |
| 5 | Repo `.agents/hindsight.md` bank-id cross-check | matches `coding-agent::HospiceInfo` |
| 6 | `git status --short` | clean — no bank action touched the working tree |