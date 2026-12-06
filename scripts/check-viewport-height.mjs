// Headless regression guard for the desktop map-page height (ux-review B1,
// ADR-0040 verification metric).
//
// ADR-0040 §5 defines the metric `document.documentElement.scrollHeight <=
// window.innerHeight`. B1 (Cycle 9, 914e3a4, removed the shell's viewport
// clamp) broke it on the map route: the 188-item list stretched the row to
// ~12,000 px instead of scrolling inside the panel. This check serves the
// built `dist/` with `vite preview` and asserts the metric on the map route
// at desktop (1440x900) and mobile (375x812).
//
// Scope note: the metric is asserted on the MAP route only. Content pages
// (e.g. #about) are deliberately taller than the viewport — Cycle 9's D1
// footer-overlap fix keeps them growing via `.app { min-height: 100% }` — so
// the ADR-0040 metric does not apply to them. ux-review S1 (ADR-0049) brought
// the mobile map route within the budget too (`.app.app-map-route { overflow:
// hidden }` contains the off-canvas sheet), so the metric is now asserted at
// both viewports; mobile additionally asserts that the panel list scrolls
// inside its own box instead of stretching the page.
//
// Requires a prior `npm run build` (dist/) and the playwright chromium
// binary (`npx playwright install chromium`); CI installs both. On any
// failure the script prints the measured numbers and exits 1.
//
// Usage: node scripts/check-viewport-height.mjs
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const distIndex = join(repoRoot, 'dist', 'index.html');
if (!existsSync(distIndex)) {
  console.error('check-viewport-height: dist/index.html missing — run `npm run build` first.');
  process.exit(1);
}

const VIEWPORTS = [
  { label: 'desktop', width: 1440, height: 900, clampToViewport: true },
  // ux-review S1 / ADR-0049: the mobile map route is now within the
  // ADR-0040 budget too (the map-route shell clips the off-canvas sheet),
  // so the scrollHeight <= innerHeight metric applies here as well.
  { label: 'mobile', width: 375, height: 812, clampToViewport: true },
];

// Pick a free port (4173 may be taken by a dev server in a parallel session).
const PORT = await new Promise((resolve, reject) => {
  const srv = createServer();
  srv.once('error', reject);
  srv.listen(0, '127.0.0.1', () => {
    const { port } = srv.address();
    srv.close(() => resolve(port));
  });
});

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch (err) {
  console.error(`check-viewport-height: cannot import playwright: ${err.message}`);
  process.exit(1);
}

const preview = spawn(
  process.execPath,
  [
    join(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js'),
    'preview',
    '--host',
    '127.0.0.1',
    '--port',
    String(PORT),
    '--strictPort',
  ],
  { cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'] },
);
let previewLog = '';
preview.stderr.on('data', (d) => (previewLog += d));
preview.stdout.on('data', (d) => (previewLog += d));
const stopPreview = () => {
  try {
    preview.kill('SIGTERM');
  } catch {
    /* already gone */
  }
};
process.on('exit', stopPreview);

// Wait for the preview server to accept connections (bounded).
const deadline = Date.now() + 30_000;
let up = false;
while (Date.now() < deadline) {
  try {
    const res = await fetch(`http://127.0.0.1:${PORT}/`);
    if (res.ok) {
      up = true;
      break;
    }
  } catch {
    /* not up yet */
  }
  if (preview.exitCode !== null) break;
  await new Promise((r) => setTimeout(r, 250));
}
if (!up) {
  console.error(`check-viewport-height: vite preview did not come up on port ${PORT}.\n${previewLog.slice(-800)}`);
  process.exit(1);
}

let browser;
try {
  browser = await chromium.launch();
} catch (err) {
  const msg = String(err && err.message ? err.message : err);
  if (/executable|browserType\.launch|ENOENT|Cannot find module/i.test(msg)) {
    console.error('check-viewport-height: chromium binary not found — install with: npx playwright install chromium');
  } else {
    console.error(`check-viewport-height: headless launch failed: ${msg.slice(0, 200)}`);
  }
  process.exit(1);
}

let failed = false;
try {
  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    try {
      await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'load', timeout: 30_000 });
      await page.waitForSelector('.app-map-wrap', { timeout: 30_000 });
      // Let Leaflet finish sizing the canvas before measuring.
      await page.waitForTimeout(1_500);
      const m = await page.evaluate(() => {
        const list = document.querySelector('.panel-list');
        return {
          scrollHeight: document.documentElement.scrollHeight,
          innerHeight: window.innerHeight,
          listClient: list ? list.clientHeight : -1,
          listScroll: list ? list.scrollHeight : -1,
        };
      });
      const okHeight = vp.clampToViewport ? m.scrollHeight <= m.innerHeight : true;
      // The list must scroll inside its own box, not stretch the page.
      const okList = m.listScroll > m.listClient;
      if (okHeight && okList) {
        console.log(
          `check-viewport-height: OK ${vp.label} ${vp.width}x${vp.height} — scrollHeight ${m.scrollHeight} vs innerHeight ${m.innerHeight} (metric: scrollHeight <= innerHeight, ADR-0040 §5); panel list scrolls internally (${m.listClient} < ${m.listScroll}).`,
        );
      } else {
        failed = true;
        console.error(
          `check-viewport-height: FAIL ${vp.label} ${vp.width}x${vp.height} — scrollHeight ${m.scrollHeight} vs innerHeight ${m.innerHeight} (metric: scrollHeight <= innerHeight, ADR-0040 §5); panel list clientHeight ${m.listClient} vs scrollHeight ${m.listScroll} (expected internal scroll). Regression of ux-review B1.`,
        );
      }
    } catch (err) {
      failed = true;
      console.error(`check-viewport-height: FAIL ${vp.label} — ${err.message}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  stopPreview();
}

if (failed) process.exit(1);
console.log('check-viewport-height: OK');
process.exit(0);