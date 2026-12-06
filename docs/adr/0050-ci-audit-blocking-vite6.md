# ADR 0050 — CI dependency audit flipped to blocking; vite 6.4.6

**Status:** accepted (2026-12-06)

## Context

Issue #10 (W10/G-03+G-04, dependency health) required: (1) `vite` upgraded
to the latest 6.x so the `esbuild` advisory resolves via it, and (4) the CI
audit job flipped from advisory to blocking once the disposition landed.

The recorded flip trigger (issue #5/W5 criterion 4, review §3.3, carried in
`.github/workflows/ci.yml`): *"flip when W10 (dependency health) disposition
lands; owner: repo maintainer."* The disposition landed 2026-12-06:

- **vite 5.4.8 → 6.4.6** (latest 6.x). `esbuild` resolves via vite 6
  (0.25.12), closing both the vite HIGH and esbuild MODERATE advisories.
  The major was verified against the gate chain: build output changes only
  in the content-hashed asset filenames (231-file dist tree, byte-identical
  across a double build per ADR-0015; prerender page count unchanged at 218
  files / 208 hospice pages).
- **xlsx@0.18.5** stays carried as a scoped, dated risk-accept (ADR-0048,
  owner decision 2026-12-05, issue #14): build-time-only, single consumer,
  pinned committed input, never served, no npm fix. ADR-0048's statement
  that the audit job "stays advisory" described the state at its acceptance
  date; this ADR records the flip that its revisit-trigger framework
  anticipated once the vite side of the disposition landed.

## Decision

1. The `audit` job in `.github/workflows/ci.yml` is **blocking**
   (`continue-on-error` removed).
2. The gate is `npm audit --audit-level=high --json` piped through
   `scripts/check-audit.mjs`, which fails on any high-or-critical advisory
   **except** the two risk-accepted xlsx advisories recorded in ADR-0048
   (GHSA-4r6h-8v6p-xvw6, GHSA-5pgg-2g8v-p4x9). The tolerance is scoped to
   exactly those two GHSA ids on exactly that one package: a new advisory
   on any package, or a third advisory on `xlsx`, fails the job.
3. Owner: repo maintainer (TheJamLabs / James Woodruff), per the recorded
   trigger.

## Consequences

- Any future high-or-critical advisory on any dependency reds CI with no
  remediation path available in-job — the intended posture for a blocking
  gate. The only tolerated carry is the ADR-0048 pair; when any ADR-0048
  revisit trigger fires (npm fix published, reader change, pin update,
  wholesale replace), the risk-accept set in `scripts/check-audit.mjs` must
  be updated in the same change (removed when fixed, re-recorded via a new
  owner decision if re-carried).
- The gate is self-documenting: the tolerated ids live in one script next
  to the ADR they implement, not in workflow YAML.