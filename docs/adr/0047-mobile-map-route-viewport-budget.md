# ADR-0047 — Mobile map-route viewport budget (ux-review S1 fix)

**Status:** accepted (2026-12-05)

## Context

The UX review (`.agents/ux-review.md`, S1) measured the mobile map route at
375×812 with `document.documentElement.scrollHeight = 1,189 px` against
`window.innerHeight = 812 px` — 377 px over the ADR-0040 §5 budget
(`scrollHeight <= innerHeight`). The overshoot tracked the closed bottom
sheet's box (`top:742 + height:447 = 1,189`): the sheet is
`position: absolute` + `translateY(105%)` off-canvas (Cycle 9 D3), and its
transformed box extended the document's scroll height even though the page
never visibly scrolled (`scrollingElement.scrollTop` stayed 0).

ADR-0046 (B1 fix) clamped the desktop map route via
`.app.app-map-route { height: 100% }` and left the mobile overshoot tracked
separately as S1, with the mobile check asserting only the list-scroll
behaviour. This ADR closes S1.

## Decision

1. **Clip the map-route shell's overflow.** `.app.app-map-route { overflow:
   hidden }` contains the off-canvas sheet (and any transformed overlay)
   inside the clamped shell, so the document's scroll height equals the
   viewport in every sheet state. The sheet, FAB and scrim sit above the
   fold and are unaffected; the footer stays reachable (the document no
   longer scrolls at all on the map route — the sheet is the scroll surface
   there, as designed).
2. **Give the map column a definite height.** The selection card + map column
   (`.app-map-col`, the former `.app-map`) is the shell's only in-flow
   content on mobile (the sheet is `position: absolute`), so it carries
   `height: 100%` to fill the clamped shell. Without it the column
   content-sized to 0 and the absolutely-positioned overlays (legend key,
   selection card) resolved against a zero-height box.
3. **Enforce the metric on mobile in CI.** `scripts/check-viewport-height.mjs`
   now asserts `scrollHeight <= innerHeight` at 375×812 as well as desktop
   (the mobile `clampToViewport` flag flips to true), so the ADR-0040 budget
   is CI-enforced at both viewports.

## Alternatives considered

- **`overflow-x: clip` only** — would not contain the sheet's vertical
  overshoot (the 377 px came from the sheet's height, not width). Rejected.
- **Keep the mobile overshoot and document it as an exception** — the review
  explicitly recommends locking the metric down ("cheap to lock down
  alongside B1"); an exception would leave the ADR-0040 acceptance line
  unmet on the primary mobile surface. Rejected in favour of the clip.
- **Move the sheet into the document flow on mobile** — would change the
  sheet/FAB interaction model (Cycle 9 D3) and risk the footer-overlap class
  of bug. Rejected.

## Consequences

- Mobile map route: `scrollHeight == innerHeight` (812 == 812) in closed,
  sheet-open, FAB-expanded and post-select states; footer reachable; sheet,
  FAB, scrim and selection card behaviour unchanged.
- The ADR-0040 §5 metric is now CI-enforced at both 1440×900 and 375×812.
- The off-canvas map column (Cycle 9 D3) remains below the fold behind the
  sheet by design; clipping does not make it visible, it only stops it
  extending the document.