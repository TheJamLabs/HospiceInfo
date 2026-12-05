# ADR-0046 — Map-route viewport clamp (ux-review B1 fix) + CI height guard

**Status:** accepted (2026-12-05)

## Context

The UX review (`.agents/ux-review.md`, B1) measured the desktop map page at
1440×900 growing to **12,132 px** of document height instead of filling the
viewport: the 188-item hospice list laid out as an 11,807 px column, the map
canvas as a 14,405 px strip, and the user had to scroll the entire page to
reach the bottom of the list.

**Root cause:** Cycle 9 (`914e3a4`) replaced `.app { min-height: 0; height:
100% }` with `.app { min-height: 100% }` to fix the *mobile* content-page
footer overlap (D1 — content pages taller than the viewport were clipped by
the height-clamped shell). But the `.app` class is **shared by the outer
shell** (`AppShell.tsx`, must be a column clamped to the viewport on the map
route) **and the inner map row** (`App.tsx`, inside `main.app-body`), so the
clamp that kept the desktop map row bounded was removed for both. The height
chain `html, body, #root { height: 100% }` → `.app` broke at the `.app` step,
and `main.app-body` (`flex: 1 1 auto; min-height: 0`) became content-sized.

CI did not catch it: `check:layout` asserts only `flex-direction`/`flex`
declarations — zero height assertions — and ADR-0040 §5's verification metric
(`document.documentElement.scrollHeight <= window.innerHeight`) was never
wired into the gate chain.

## Decision

1. **Scope the clamp to the map route.** The shell keeps `.app { min-height:
   100% }` (content pages keep growing — Cycle 9 D1 preserved). AppShell
   gains a `mapRoute` prop; on the map route it adds `.app-map-route` to the
   shell, and `.app.app-map-route { height: 100% }` restores the definite
   viewport height the map row needs. Content routes are unaffected.
2. **Give the panel a definite height.** `.app-panel { height: 100% }` so the
   panel's `h-100` inner column resolves against it: `.panel-list`
   (`overflow: auto`) then scrolls inside the panel instead of stretching the
   row. This is load-bearing on mobile too — the bottom sheet's own height
   rule (`.app-sheet-open .app-panel`, ≤768 px) would otherwise lose to the
   content-sized panel and the sheet would grow to the full list height.
3. **CI regression guard.** `scripts/check-viewport-height.mjs` (npm script
   `check:viewport-height`, wired into `.github/workflows/ci.yml` after the
   build) serves `dist/` with `vite preview` and asserts, headless:
   - desktop 1440×900, map route: `scrollHeight <= innerHeight` (the
     ADR-0040 §5 metric) **and** the panel list scrolls internally
     (`list.scrollHeight > list.clientHeight`);
   - mobile 375×812, map route: the list-scroll assertion only — the mobile
     map route is intentionally taller than the viewport (the off-canvas map
     column sits below the fold behind the sheet, Cycle 9 D3), so the
     ADR-0040 metric is a desktop check there. The mobile overshoot itself is
     tracked separately as ux-review S1.
   The guard was negative-tested: with the clamp removed it exits 1
   (`scrollHeight 12132 vs innerHeight 900`); with the fix it exits 0.

## Alternatives considered

- **Restore `height: 100%` on the shared `.app` rule** — re-breaks the mobile
  content-page footer overlap Cycle 9 fixed (content pages clipped, footer
  unreachable). Rejected.
- **Split the shared `.app` class into `.app-shell` / `.app-maprow`** — the
  durable structural fix the review recommends for the recurring shared-class
  hazard, but a larger refactor touching AppShell, App and the prerendered
  markup. The scoped-class approach achieves the same behaviour with a
  minimal diff; the split remains a candidate follow-up.
- **Extend `check:layout` with height assertions** — `check:layout` parses
  `styles.css` statically and cannot measure layout; the defect is a
  computed-layout regression, so a headless measurement is the only faithful
  guard.

## Consequences

- Desktop map page fills the viewport (900 px of 900 px at 1440×900); the
  list scrolls in its own 575 px box; the map canvas is viewport-sized.
- Mobile is unchanged: sheet opens/closes via the FAB, list scrolls inside
  the sheet, content pages grow and the footer stays reachable (Cycle 9 D1).
- The bug class is CI-enforced: any future change that removes the map
  route's viewport clamp or the panel's definite height fails the gate chain.
- The shared `.app` class hazard remains (three desktop layout bugs to date);
  splitting it is deferred as a candidate follow-up.