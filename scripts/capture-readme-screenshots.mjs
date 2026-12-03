/**
 * Captures the Collision Box Builder with one synthetic five-box table.
 * Command: npm run capture:readme-screenshots
 * Outputs: docs/images/builder-light.png and docs/images/builder-dark.png
 * Edit SAMPLE_PROJECT below to change the sample. No real browser data is read.
 * The 1440x1200 viewport includes the code panel below the 640px WebGL view.
 * The fixed clock stabilizes the footer year and project timestamps; timers run.
 * Only development overlays are hidden; no live product content is suppressed.
 * Images are buffered until browser/server cleanup, then written to docs/images/.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viewport = { width: 1440, height: 1200 };
const time = new Date('2026-12-01T12:00:00Z');
const shape = (name, bounds, markerColor) => ({
  id: `sample-${name}`, name, visible: true, markerColor, markerColorSource: 'selected',
  minX: bounds[0], minY: bounds[1], minZ: bounds[2],
  maxX: bounds[3], maxY: bounds[4], maxZ: bounds[5],
  pivotX: 0, pivotY: 0, pivotZ: 0, rotationX: 0, rotationY: 0, rotationZ: 0,
});
const SAMPLE_PROJECT = {
  id: 'readme-sample-table', name: 'Sample Oak Table',
  createdAt: time.getTime(), lastModified: time.getTime(),
  shapes: [
    shape('table_top', [0, 13, 0, 16, 16, 16], 'Orange'),
    shape('leg_front_left', [1, 0, 1, 3, 13, 3], 'Light Blue'),
    shape('leg_front_right', [13, 0, 1, 15, 13, 3], 'Light Blue'),
    shape('leg_back_left', [1, 0, 13, 3, 13, 15], 'Light Blue'),
    shape('leg_back_right', [13, 0, 13, 15, 13, 15], 'Light Blue'),
  ],
};
const state = { version: '1.1.0', activeProjectId: SAMPLE_PROJECT.id, projects: [SAMPLE_PROJECT] };
const started = Date.now();
const images = [];
const server = await createServer({
  root, configFile: path.join(root, 'vite.config.ts'), logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, strictPort: true, open: false },
});
let browser;
try {
  // Vite's listen(0) defaults to 5173; bind the underlying HTTP server instead.
  await new Promise((resolve, reject) => {
    server.httpServer.once('error', reject);
    server.httpServer.listen({ port: 0, host: '127.0.0.1' }, resolve);
  });
  const address = server.httpServer.address();
  if (!address || typeof address === 'string') throw new Error('Missing Vite port');
  const origin = `http://127.0.0.1:${address.port}`;
  console.log(`Capture server: ${origin} (node PID ${process.pid})`);
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: 'reduce',
    locale: 'en-US', timezoneId: 'UTC', serviceWorkers: 'block',
  });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.origin === origin || ['data:', 'blob:'].includes(url.protocol)
      ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.clock.setFixedTime(time);
  await page.addInitScript(({ sample, theme }) => {
    localStorage.setItem('theme', theme);
    localStorage.setItem('cm-modding-tools:collision-builder-state', JSON.stringify(sample));
  }, { sample: state, theme });
  await page.goto(`${origin}/collision-box-builder?project=${SAMPLE_PROJECT.id}`, {
    waitUntil: 'domcontentloaded', timeout: 90_000,
  });
  await page.getByRole('heading', { name: 'Collision Box Builder', exact: true }).waitFor();
  await page.getByRole('heading', { name: SAMPLE_PROJECT.name, exact: true }).waitFor();
  await page.getByText('leg_back_right', { exact: true }).waitFor();
  // Select a shape just as a user would, so the coordinate controls are visible.
  await page.getByText('table_top', { exact: true }).click();
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas');
    const gl = canvas?.getContext('webgl2');
    return gl && gl.getParameter(gl.VERSION) && canvas.width > 0;
  });
  // Inspect actual corner hosts, including shadow roots and parent chains.
  const corner = await page.evaluate(() => {
    const inspect = () => {
      const seen = new Set();
      const walk = (element, x, y) => {
        if (!(element instanceof Element) || seen.has(element)) return;
        seen.add(element);
        for (const child of element.shadowRoot?.elementsFromPoint(x, y) ?? []) walk(child, x, y);
        walk(element.parentNode instanceof ShadowRoot ? element.parentNode.host : element.parentElement, x, y);
      };
      for (const [x, y] of [[innerWidth - 20, innerHeight - 15], [innerWidth - 40, innerHeight - 30]]) {
        for (const element of document.elementsFromPoint(x, y)) walk(element, x, y);
      }
      return [...seen].map((element) => ({ tag: element.tagName, class: element.getAttribute('class') }));
    };
    const before = inspect();
    for (const host of document.querySelectorAll('[class*="TanStackRouterDevtools"], .tsqd-parent-container')) {
      host.style.setProperty('display', 'none', 'important');
    }
    return { before, after: inspect() };
  });
  console.log(`Corner DOM: ${JSON.stringify(corner)}`);
  if (corner.after.some((element) => /TanStackRouterDevtools|tsqd/.test(element.class ?? ''))) {
    throw new Error('Devtools still visible at the capture corner');
  }
    await page.waitForFunction((expected) =>
      localStorage.getItem('theme') === expected &&
      document.documentElement.classList.contains('dark') === (expected === 'dark') &&
      document.documentElement.style.colorScheme === expected, theme);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(500);
    if (await page.getByRole('dialog').count()) throw new Error('Unexpected dialog');
    if (await page.getByText(/Import aborted|Something went wrong|Structural warning/).count()) throw new Error('Visible error or warning');
    if (errors.length) throw new Error(`Page errors: ${errors.join('; ')}`);
    images.push({ name: `builder-${theme}.png`, text: await page.locator('main').innerText(), buffer: await page.screenshot({ fullPage: false, animations: 'disabled' }) });
    await context.close();
  }
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
if (images.length !== 2 || images[0].buffer.readUInt32BE(16) !== images[1].buffer.readUInt32BE(16) ||
    images[0].buffer.readUInt32BE(20) !== images[1].buffer.readUInt32BE(20)) {
  throw new Error('Screenshot pair dimensions differ');
}
if (images[0].text !== images[1].text) {
  throw new Error('Screenshot pair main text differs');
}
await mkdir(path.join(root, 'docs/images'), { recursive: true });
for (const { name, buffer } of images) {
  await writeFile(path.join(root, 'docs/images', name), buffer);
  console.log(`Saved docs/images/${name} (${viewport.width}x${viewport.height}, ${buffer.length} bytes)`);
}
console.log(`Capture and cleanup completed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
