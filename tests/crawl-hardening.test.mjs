// ADR-0047 (issue #12): offline tests for the three ADR-0044 hardening
// candidates — SEC10-01 (redirect-steered egress), SEC10-02 (cross-site
// shop-link fetch), SEC10-07 (hostile JS in local Chromium).
//
// Zero network (house rule): global fetch is stubbed per case. The redirect
// logic is exercised through the exported fetchText seam (not crawlRow), so
// no headless escalation and no real browser is ever reached. The crawl
// script is import-guarded (isMain), so importing it runs no crawl. SEC10-07
// is asserted by source inspection (the headless context is never launched in
// tests); its runtime behaviour is recorded in ADR-0047.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  transportFailure,
  findShopLink,
  sameRegistrableDomain,
  fetchText,
  setPaceMs,
} from '../scripts/crawl-hospice-shops.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCRIPT_PATH = join(__dirname, '..', 'scripts', 'crawl-hospice-shops.mjs');

// A response shaped like fetch()'s, with a headers map.
const makeRes = (status, headers, body) => ({
  status,
  ok: status >= 200 && status < 300,
  headers: { get: (name) => (headers && headers[name.toLowerCase()]) ?? null },
  text: async () => (body === null ? '' : body),
  arrayBuffer: async () => new TextEncoder().encode(body === null ? '' : body).buffer,
});

const redirect = (location) => makeRes(302, { location: location }, null);

test('SEC10-01: sameRegistrableDomain is registrable-domain, www-insensitive', () => {
  assert.equal(sameRegistrableDomain('https://www.a.org/x', 'https://a.org/y'), true);
  assert.equal(sameRegistrableDomain('https://a.org/x', 'https://b.org/y'), false);
  assert.equal(sameRegistrableDomain('https://a.org/x', 'https://a.org.attacker.com/y'), false);
  assert.equal(sameRegistrableDomain('https://a.org/x', 'http://a.org/y'), true);
  assert.equal(sameRegistrableDomain('https://a.org/x', 'ftp://a.org/y'), false);
  assert.equal(sameRegistrableDomain('not a url', 'https://a.org/y'), false);
});

test('SEC10-01: a same-origin redirect is followed and the body is returned', async () => {
  const original = globalThis.fetch;
  setPaceMs(0);
  const seen = [];
  try {
    globalThis.fetch = async (url, opts) => {
      seen.push({ url, redirect: opts && opts.redirect });
      if (seen.length === 1) return redirect('https://target.org/shop');
      return makeRes(200, {}, '<html>ok</html>');
    };
    const out = await fetchText('https://target.org/');
    // Redirects are followed manually (redirect: 'manual'), not by fetch.
    assert.equal(seen[0].redirect, 'manual', 'redirects must be followed manually');
    assert.equal(seen[1].url, 'https://target.org/shop', 'same-origin redirect must be followed');
    assert.equal(out.status, 200);
    assert.equal(out.text, '<html>ok</html>');
  } finally {
    globalThis.fetch = original;
  }
});

test('SEC10-01: a cross-origin redirect is NOT followed (no egress to the target)', async () => {
  const original = globalThis.fetch;
  setPaceMs(0);
  const seen = [];
  try {
    globalThis.fetch = async (url) => {
      seen.push(url);
      if (!new URL(url).hostname.endsWith('target.org')) throw new Error('unexpected egress: ' + url);
      return redirect('https://attacker.example/steer');
    };
    const out = await fetchText('https://target.org/');
    assert.equal(seen.includes('https://attacker.example/steer'), false, 'the cross-origin redirect must not be fetched');
    assert.equal(out.status, 302, 'the refused 3xx is returned as-is');
    assert.equal(out.text, null, 'a refused redirect carries no body');
  } finally {
    globalThis.fetch = original;
  }
});

test('SEC10-01: a redirect loop is capped and returns a non-transient failure', async () => {
  const original = globalThis.fetch;
  setPaceMs(0);
  let calls = 0;
  try {
    globalThis.fetch = async (url) => {
      if (!new URL(url).hostname.endsWith('target.org')) throw new Error('unexpected egress: ' + url);
      calls += 1;
      return redirect('https://target.org/loop');
    };
    const out = await fetchText('https://target.org/');
    assert.ok(calls <= 7, `redirect cap must bound the fetches, got ${calls}`);
    assert.equal(out.status, 0, 'the redirect cap yields a non-transient failure status');
    assert.equal(out.text, null);
    assert.equal(transportFailure(out), false, 'the cap failure is not a transient transport failure');
  } finally {
    globalThis.fetch = original;
  }
});

test('SEC10-01: a refused cross-origin 3xx is not a transient transport failure', () => {
  // A refused cross-origin redirect surfaces as its 3xx status, which is not a
  // transient transport failure — so it can never be mistaken for a retryable
  // network error or a fabricated row.
  assert.equal(transportFailure({ status: 302, text: null }), false);
});

test('SEC10-02: findShopLink refuses a cross-site shop link', () => {
  const html = '<nav><a href="https://other.example/donate">Donate / shop</a></nav>';
  assert.equal(findShopLink(html, 'https://target.org/'), null, 'a cross-site shop link must be refused');
});

test('SEC10-02: findShopLink accepts a same-site shop link', () => {
  const html = '<nav><a href="/shop">Shop</a></nav>';
  assert.equal(
    findShopLink(html, 'https://target.org/'),
    'https://target.org/shop',
    'a same-site shop link must be accepted'
  );
});

test('SEC10-02: findShopLink skips a cross-site link and takes a later same-site one', () => {
  const html =
    '<nav><a href="https://other.example/donate">Donate</a> ' +
    '<a href="/shop">Shop</a></nav>';
  assert.equal(findShopLink(html, 'https://target.org/'), 'https://target.org/shop');
});

test('SEC10-07: the headless context disables JS, blocks service workers, and gates to same-origin', () => {
  const src = readFileSync(SCRIPT_PATH, 'utf8');
  assert.match(src, /javaScriptEnabled:\s*false/, 'headless must disable JavaScript');
  assert.match(src, /serviceWorkers:\s*'block'/, 'headless must block service workers');
  assert.match(src, /context\.route\(/, 'headless must gate requests by origin');
  assert.match(src, /route\.abort\(\)/, 'cross-origin headless requests must be aborted');
});