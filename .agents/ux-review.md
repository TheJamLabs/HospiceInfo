# UX Design Review — Hospice Finder UK

**Run:** full UX/visual review, 2026-12-05 · **Repo:** TheJamLabs/HospiceInfo @ `06b89c0` (main, PR #19 merged)
**Scope:** review-only. No code changed, no issues filed, no PRs. Recommendations only — the owner decides what to action.
**Method:** app run locally (`npm install`, Vite dev server + `vite preview` production build) and reviewed in a headless browser at desktop (1440×900) and mobile (375×812) viewports, against the **live production site** `https://hospiceinfo.pages.dev`. Findings cross-checked against the repo's own design decisions (`.agents/` artifacts, `docs/adr/`, `src/styles.css`). Screenshots in `.agents/*.png` (also saved as artifacts).

> **Skills note:** the `visual-reviewer` and `designer` skills named in the brief are **not available** in this environment (the available set is code-review, reviewer, qa-engineer, security, coder, etc. — no visual-reviewer/designer). This is therefore a **rigorous manual review** using the browser tooling plus the repo's own documented UX decisions as the rubric, as the brief permits.

---

## Verdict

**The app's UX thinking is strong and most of it works well** — the PR #19 map fix is a genuine improvement, search/selection/postcode flows are polished, children's mode and nation filters behave, empty/error states are present and kind, and the dark theme and keyboard focus are solid.

**But there is one Blocking defect that dominates everything else:** on desktop the entire map + panel column grows to ~12,000 px instead of filling the viewport, so the live site's primary desktop experience is broken. This is a live-site regression and should be the single most valuable thing fixed.

---

## Findings

### 🔴 BLOCKING

#### B1 — Desktop: map + panel grow to ~12,000 px instead of filling the viewport (live-site regression)

**Evidence (measured identically on dev server, production build, and the live site):**

| Metric | Value | Expected |
|---|---|---|
| Viewport | 1440×900 | — |
| `main.app-body` height | **12,004 px** | ~771 px |
| `.app-map` / `.leaflet-container` height | **12,004 px** | ~771 px |
| `.app-panel` height | 12,004 px | ~771 px |
| overlay canvas height | **14,405 px** | ~771 px |
| `document.scrollHeight` | **12,132 px** | ≤ 900 px |
| Visible map slice | ~793 px of 12,004 px | full |
| Panel list internal scroll | **none** (`clientHeight == scrollHeight == 11,807`) | list scrolls in its own box |

- The 188-item hospice list lays out as an **11,807 px column** that stretches the whole row; the user must scroll the **entire 12,132 px page** to reach the bottom of the list, and the map canvas is a 14,405 px strip. Screenshots: `.agents/prod-01-initial-1440.png`, `.agents/prod-03-scrolled-top.png`, `.agents/prod-04-scrolled-mid.png`, `.agents/live-01-initial.png`, `.agents/live-02-scrolled.png`.
- **Root cause (CSS):** `src/styles.css:75-81` — the shared `.app` rule declares `min-height: 100%` but **no `height`**. Git history shows Cycle 9 (`914e3a4`) replaced `.app { min-height: 0; height: 100% }` with `.app { min-height: 100% }` (diff confirmed via `git log -S 'min-height: 100%'`). The removed `height: 100%` was what clamped the outer shell to the viewport; without it, `main.app-body` (`flex: 1 1 auto; min-height: 0`) becomes content-sized, so the inner `.app-body > .app` row and its panel list drive the height instead of being constrained. The height chain `html,body,#root{height:100%}` → `.app` is broken at the `.app` step.
- **Why CI didn't catch it:** the `check:layout` gate (`scripts/check-map-layout.mjs`, wired in `.github/workflows/ci.yml:58`) only asserts `flex-direction`/`flex` declarations on `.app`, `.app-body > .app`, `.legend-grid` — it has **zero height assertions** (`grep -c height` → 0). ADR-0040's own verification criterion (`document.documentElement.scrollHeight <= window.innerHeight`) is not enforced in CI.
- **Why it exists:** Cycle 9 removed the height clamp to fix the *mobile* "About page footer overlap" (`.agents/pipeline.md:2464`, item D1 — content pages overflowing the height-clamped `.app { height: 100% }`). The fix for mobile content pages broke the desktop map page, because the `.app` class is **shared by the outer shell and the inner map container** (the same shared-class trap documented in `.agents/root-cause.md` §2).

**Recommendation:** restore a definite height on the shell **without** re-breaking mobile content pages. The cleanest options, in order of preference:
1. Scope the clamp so content pages can still grow: keep `.app { min-height: 100% }` for the shell, but give the **map page's** inner row a bounded height — e.g. `.app-body > .app { height: 100%; }` (or `min-height: 0` + `overflow: hidden` on `main.app-body`) so the panel list scrolls internally on the map route only.
2. Or split the shared `.app` class into two (`.app-shell` / `.app-maprow`) so the shell and the map row can carry different height rules — this also removes the recurring shared-class hazard that has now caused three separate desktop layout bugs (root-cause.md, this finding).
3. **Add a height regression guard:** extend `check:layout` (or add a small headless check) to assert `document.documentElement.scrollHeight <= window.innerHeight + tolerance` on the map route at ≥1280 px, so this class of bug cannot ship silently again. ADR-0040 already defines the metric; it just isn't wired into CI.

**Severity rationale:** it is the live site, it is the primary desktop experience, it affects every desktop visitor, and it defeats the app's core "map fills the screen, list scrolls beside it" design. This is the single most valuable next improvement.

---

### 🟠 SHOULD-FIX

#### S1 — Mobile: document height exceeds viewport (ADR-0040 budget technically not met)

**Evidence:** at 375×812, `document.scrollHeight = 1,189 px` vs `innerHeight = 812 px` (377 px over). The overshoot tracks the closed bottom sheet's box (`top:742 + height:447 = 1,189`). In practice the page does **not** visibly scroll (`scrollingElement.scrollTop` stays 0 when set), so it is not user-visible today — but ADR-0040's acceptance criterion (`scrollHeight <= innerHeight` in all 5 states) is not literally satisfied, and the same missing height clamp that causes B1 is implicated.
**Recommendation:** when fixing B1, assert the ADR-0040 metric on mobile too (the sheet is `position:absolute` + `translateY(105%)`; ensure the off-canvas sheet does not extend the document's scroll height, e.g. `overflow-x: clip` / `overflow: hidden` on the shell at ≤768 px, or contain the sheet's overflow). Low user impact today, but it's the documented acceptance line and it's cheap to lock down alongside B1.

#### S2 — Selection state is not announced to assistive tech

**Evidence:** the map container has no `role`/`aria-label` (Leaflet default); `.panel-item` buttons carry no `role`, `aria-selected`, or `aria-current`; the selection card (`.app-selection`) appears/changes with no `aria-live` region. A screen-reader user who clicks a marker or list item gets no announcement that a hospice was selected or what the selection card now says. (Search input, burger menu, and skip-link ARIA are all correct — see Positives.)
**Recommendation:** add `aria-live="polite"` to the selection card (or a visually-hidden live region that mirrors the selection), and mark the active panel item with `aria-current="true"` / `aria-selected`. Give the map container an `aria-label` ("UK hospice catchment map"). Small, high-value for an accessibility-labelled product (the footer already links an Accessibility page).

#### S3 — Light-theme title link contrast is borderline (4.50:1)

**Evidence:** measured contrast of the `H1` title link in light theme = **4.50:1** (dark theme 7.47:1; muted panel text 13.86–15.43:1; badge 19.92:1 — all fine). 4.50:1 is exactly the AA threshold for normal text and the title is large/bold (so it passes AA-large comfortably), but it sits right on the line with no margin.
**Recommendation:** nudge the light-theme title/link colour a few points darker (or confirm it's intentionally treated as large text) so it isn't riding the exact threshold. Cosmetic; lowest priority of the should-fixes.

---

### 🟢 NICE-TO-HAVE

#### N1 — Legend/colour key is modal-only
The catchment colour key was deliberately retired from the map into the Source & Methodology modal (work-list item 20, `Legend.tsx`). That's a defensible decision, but a first-time desktop user has no on-map hint of what the colours/counts mean until they open the modal. Consider a small "?" affordance near the zoom controls, or a one-line caption. Purely additive.

#### N2 — Postcode 404 logs a console error on a genuine no-match
An unmatched postcode (`ZZ99 9ZZ`) correctly shows a kind inline message ("We couldn't match that postcode… You can search the list instead"), but the underlying `/api/postcodes/...` call returns 404 and logs a console error. Harmless to users; worth a silent/expected-failure path so the console stays clean for debugging.

#### N3 — Nation filter + children's mode can produce an empty result with no guidance
Children's mode + Wales = 0 hospices; the empty state ("No hospices match the current filters.") is present and correct, but doesn't suggest loosening a filter. A one-line "try clearing the nation filter" hint would soften the dead end. Minor.

---

## Positives (verified working — keep these)

- **PR #19 map fix reads well from a user's perspective.** Initial view now frames real UK data (tile centre z7/x62/y39 ≈ central England, not the Solway Firth); `mapBounds.ts` derives nation/selection/shop bounds from the shipped datasets with a sane `UK_FALLBACK`. **Shop-focus behaviour is obvious and correct:** clicking a shop result centres the map on *the shop* (tile z18 over Preston), not the hospice centroid — exactly what a user who searched for a shop expects. The `selectionBounds`/`shopBounds` "never guess, return null" contract is a good UX decision.
- **Search flows are polished.** Typing "lancaster" returns sectioned results (Shops 2 / Hospices 1 / GP practices 2) with clear uppercase section headers; "shop" returns 19 shops. Results are clickable and sync the map + selection card + active panel row.
- **Postcode "Start here" flow works end-to-end.** `LA1 2HL` → resolves to St John's Hospice, Lancaster, with an "Open in panel" action that selects the hospice, syncs the panel, and zooms the map (z10). Invalid postcode gives a helpful inline recovery message.
- **Children's mode** correctly filters to 20 children's hospices (1,033 practices); nation filters (All/England/Scotland/Wales/NI) work; counts update live ("20 of 20 hospices").
- **Empty state** present and kind ("No hospices match the current filters.").
- **Themes** (Auto/Light/Dark) work; dark theme contrast is strong (7.47–19.92:1); Leaflet dark treatment is scoped correctly.
- **Keyboard focus** is visible on panel items (focus ring present); burger has correct `aria-label`/`aria-expanded`/`aria-controls`; skip-link present; search input labelled; heading hierarchy is sensible (H1 → H2/H3).
- **Methodology modal** opens from the footer, renders the colour key + caveats, and closes on Escape.
- **Mobile ergonomics** are good: ≥44–48 px touch targets (FAB 48 px, burger 44 px), bottom-sheet + FAB + scrim pattern, Start-here card CSS-disclosed per ADR-0038, zoom controls moved top-right on mobile per ADR-0038.
- **About/content pages** render correctly with a "← Back to map" affordance.

---

## Consistency with documented design decisions

- **ADR-0038/0040/0041 (mobile):** the sheet/FAB/CTA/start-here disclosure all match the ADRs; the one gap is the ADR-0040 `scrollHeight <= innerHeight` metric (S1) and the un-enforced verification (B1's CI gap).
- **ADR-0027 (dark theme), ADR-0028/0008 (self-hosted fonts):** respected.
- **The shared `.app` class** is the recurring structural hazard — it has now caused three desktop layout bugs (the original "map not rendering" in `root-cause.md`, the Cycle-9 mobile footer-overlap fix, and this B1). Splitting it is the durable fix.

---

## Single most valuable next improvement

**Fix B1 (desktop runaway height) and wire its regression guard into CI.** It is a live-site defect that breaks the primary desktop experience for every visitor, it's a one-to-few-line CSS change once the shared-class height chain is addressed, and adding the ADR-0040 `scrollHeight <= innerHeight` assertion to `check:layout`/CI prevents the whole class of bug from shipping again. Everything else in this review is polish by comparison.

---

*Screenshots referenced above are in `.agents/` and saved as artifacts: `prod-01-initial-1440.png`, `prod-02-top-of-page.png`, `prod-03-scrolled-top.png`, `prod-04-scrolled-mid.png`, `desktop-01-initial.png`, `live-01-initial.png`, `live-02-scrolled.png`, `live-mobile-01-initial.png`, `live-mobile-02-sheet-open.png`, `live-mobile-03-search.png`, `live-mobile-04-selected.png`, `live-mobile-05-shop-focus.png`, `live-desktop-02-selected.png`, `live-desktop-03-dark.png`, `live-desktop-04-postcode.png`, `live-about-page.png`, `live-modal-methodology.png`.*