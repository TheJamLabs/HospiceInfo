# ADR 0047 — Crawl egress hardening (SEC10-01 / SEC10-02 / SEC10-07)

**Status:** accepted (2026-12-05)

## Context

Owner decision (issue #12, 2026-12-05): **harden all three** ADR-0044
crawl-subsystem candidates that the Cycle 10 security review
(`.agents/security.md`, findings SEC10-01 / SEC10-02 / SEC10-07) recorded as
LOW / risk-accepted / design-level. The crawl is a developer-time,
operator-run task on the trusted build machine (ADR-0044, ADR-0030 trust
model); the shipped runtime is unchanged. The three candidates:

- **SEC10-01 — redirect-steered egress.** `fetchText`/`fetchBinary` used
  `redirect: 'follow'`, so any target could steer the script onto an
  arbitrary host; a redirected WAF challenge page's 403 also escalated to
  headless, whose `goto` followed its own redirects. The security review's
  own hardening option: "`redirect: 'error'` + bounded same-origin 30x
  follow".
- **SEC10-02 — cross-site shop links are fetched and can commit entries.**
  `findShopLink`/`findShopLinksOnPage` resolved relative hrefs against the
  page URL and fetched with no same-origin constraint; any link target whose
  markup yielded a structurally valid entry was fetched and could be
  committed.
- **SEC10-07 — hostile pages execute JavaScript in local Chromium.**
  `headlessRender` ran page-initiated JS during the render window;
  page-initiated requests were unpaced and unrestricted.

## Decision

All three hardenings land in `scripts/crawl-hospice-shops.mjs`, behind the
existing test seams, with offline tests in `tests/crawl-hardening.test.mjs`
(`globalThis.fetch` stubbed; no network, no browser launch in tests).

### SEC10-01 — bounded same-origin redirect follow

`fetchText` and `fetchBinary` now share `fetchWithBoundedRedirects`, which
follows 30x **manually** (`redirect: 'manual'`) instead of letting `fetch`
follow:

- A redirect is followed **only** while the `Location` stays on the same
  registrable domain as the current URL (`sameRegistrableDomain`, built on
  the existing `secondLevelDomain`, www-insensitive, http/https only).
- The hop count is capped (`MAX_REDIRECTS = 5`); exceeding the cap returns a
  non-transient failure status, never a fabricated row.
- A **cross-origin** redirect is **not** followed: the 3xx is returned as-is.
  Because a 3xx is not `r.ok` and is not in the transient set
  (`transportFailure`), the caller classifies it as a non-transient failure —
  the row is never written from a steered host, and no egress is made to the
  redirect target.

The robots gate (`checkRobots`) fetches `robots.txt` through the same shared
`fetchText`, so it now inherits the bounded same-origin follow as well. A
cross-origin robots redirect is therefore refused and the row lands in
`skipped-robots` (fail-closed) — stricter than the previous `redirect:
'follow'`, which would have fetched the redirect target's body and parsed it
as robots. (Note: the Cycle 10 security review's SEC10-04 described the
robots fetch as `redirect: 'error'`; that line-ref predates the current code
structure, where the robots fetch goes through `fetchText`.)

### SEC10-02 — same-registrable-domain shop links only

`findShopLink` and `findShopLinksOnPage` now resolve each candidate href and
keep it **only** when `sameRegistrableDomain(abs, baseUrl)` holds. A
cross-site shop link is skipped, so egress is never steered to an arbitrary
host by a link on a hospice page. Same-site links (the only kind observed in
the committed log) are unaffected.

### SEC10-07 — hardened headless context

`headlessRender` now creates its per-site context with
`javaScriptEnabled: false` and `serviceWorkers: 'block'`, and installs a
`context.route('**/*')` gate that **aborts any request whose registrable
domain differs from the target's**. Hostile page JavaScript therefore does
not execute, no service worker can be registered, and a hostile page cannot
steer the browser to an arbitrary host. The render still awaits `h1` and
settles as before; the plain→headless engagement order (ADR-0044) is
unchanged.

## Alternatives considered

1. **`redirect: 'error'` with no manual follow** (the review's other half):
   rejects every redirect, including benign same-origin ones. Rejected — it
   would break legitimate sites that redirect `/` to a canonical path, and
   the bounded same-origin follow preserves those while still refusing
   cross-origin steering.
2. **Leave the candidates risk-accepted** (the pre-decision posture): the
   owner chose to harden rather than carry, so this ADR supersedes that
   posture for these three findings.
3. **A content-security-policy or init-script payload in the headless
   context**: unnecessary once JavaScript is disabled outright; an init
   script would re-introduce the very page-execution surface SEC10-07
   targets.

## Consequences

- The crawl's egress is now confined to the target's registrable domain on
  both the plain-fetch and headless paths; a steered or cross-origin redirect
  yields a non-transient failure (no row), never egress to an attacker host.
- `fetchText` is exported as a test seam (alongside the existing `crawlRow`,
  `confirmRow`, `setPaceMs`) so the redirect logic is testable offline
  without reaching the headless escalation.
- The headless tier now renders with JavaScript disabled. Sites whose shop
  list is rendered **only** by client-side JavaScript would now fall through
  to `blocked`/`unreadable` instead of rendering — a deliberate trade-off:
  the security review's posture for these sites was already "a browsable GET
  from this machine", and the owner chose hardening over preserving that
  render capability. The committed log's two committed rows were same-site
  plain-fetch reads, so the landed data is unaffected.
- `tests/crawl-hardening.test.mjs` adds nine offline tests (redirect
  follow/refusal/cap, shop-link same-origin constraint, headless context
  assertions). SEC10-07 is asserted by source inspection because the headless
  context is never launched in tests (no chromium binary in CI).