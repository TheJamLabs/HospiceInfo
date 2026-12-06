# ADR 0048 — `xlsx@0.18.5` scoped, dated risk-accept

**Status:** accepted (2026-12-05)

## Context

Owner decision (issue #14, 2026-12-05): **carry `xlsx@0.18.5` as a scoped,
dated risk-accept** rather than replace it. The dependency carries two HIGH
advisories with **no npm fix available** (the upstream `xlsx` package on the
public registry has no patched release for them). It is used by exactly one
consumer, `scripts/extract-hospices-ni.mjs`, to read the pinned, committed
raw input `data-raw/rqia-regulated-services-2026-06.xlsx` (the RQIA "All
Registered Services" bulk export) and derive the six Northern Ireland hospice
rows (`ni-r1`–`ni-r6`).

Scope of exposure, verified against the repo:

- **Build-time only.** `xlsx` is a `devDependency`; it is imported solely by
  the NI extract script, which runs at data-landing time, never in the
  shipped app. `src/` never imports it; the runtime dependency tree is
  untouched (ADR-0044 §Consequences records the same posture for the other
  dev-only tools).
- **Pinned, committed input.** The xlsx is a committed file with a SHA-256
  provenance pin in `data-raw/pins.json` (enforced by
  `scripts/verify-pin.mjs`, G-07a) and a digest row in `data/README.md`. It
  is never re-fetched at build time; a legitimately re-fetched source must
  update its digest or the build hard-fails.
- **Never served.** The xlsx lives in `data-raw/` (committed raw registers),
  not `public/`; it is not part of the shipped snapshot and is never served
  by the site or the Pages Function.
- **Advisory status.** The CI dependency-audit job (`.github/workflows/ci.yml`,
  `audit`) stays **advisory** (`continue-on-error`): the `vite` and `xlsx`
  advisories are tracked as backlog items (milestone M3) and need an owner
  decision before any upgrade lands. This ADR is that decision for `xlsx`.
  *(Superseded 2026-12-06 by ADR-0050: with the vite side of the disposition
  landed (issue #10), the audit job flipped to blocking and tolerates only
  the two xlsx advisories risk-accepted here. The risk-accept itself is
  unchanged.)*

## Decision

Carry `xlsx@0.18.5` as a **scoped, dated risk-accept**:

- **Scope:** build-time-only dependency, single consumer
  (`scripts/extract-hospices-ni.mjs`), reading a pinned committed input,
  never served, runtime tree untouched.
- **Date:** accepted 2026-12-05 by the owner (issue #14).
- **Revisit trigger:** re-evaluate when **any** of the following lands:
  1. an npm fix for either HIGH advisory is published for `xlsx`;
  2. the NI extract is re-pointed at a different reader (removing the
     dependency);
  3. the RQIA source is re-fetched and the pin updated (the input digest
     changes, so the exposure surface must be re-assessed);
  4. the dependency-hygiene cycle (M3) decides to replace `xlsx` wholesale.

Until a trigger fires, the two HIGH advisories remain open and advisory in
CI; they are **not** a merge gate.

## Alternatives considered

1. **Replace `xlsx` with a maintained reader** (e.g. a pure-JS xlsx parser):
   deferred to the M3 dependency cycle; the owner chose to carry for now
   because the exposure is build-time-only and the input is pinned.
2. **Remove the NI extract entirely**: not viable — the six NI rows are part
   of the committed dataset.
3. **Treat the advisories as a merge gate**: rejected — there is no npm fix,
   so gating would block all work with no remediation available; the CI
   audit job is advisory by design.

## Consequences

- `xlsx@0.18.5` stays in `devDependencies`; the two HIGH advisories stay open
  and advisory in CI, recorded here as the owner's scoped, dated decision.
- The risk is bounded and auditable: one build-time consumer, one pinned
  committed input, nothing served, runtime tree untouched.
- The revisit triggers give the next dependency-hygiene cycle (M3) a concrete
  re-assessment point instead of an open-ended carry.