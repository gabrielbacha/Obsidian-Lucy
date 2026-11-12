import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';

const library = process.env.LUCY_PLAYWRIGHT_PACKAGE;
assert(library, 'Set LUCY_PLAYWRIGHT_PACKAGE to the package.json owning Playwright.');
const { chromium } = createRequire(library)('@playwright/test');
const root = process.cwd(), output = process.env.LUCY_TEST_OUTPUT;
if (output) await mkdir(output, { recursive: true });
const server = createServer(async (request, response) => {
  const file = resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
  if (!file.startsWith(root + '/') || !file.endsWith('.css')) { response.writeHead(404); response.end(); return; }
  try { response.setHeader('content-type', 'text/css'); response.end(await readFile(file)); }
  catch { response.writeHead(404); response.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
const results = [];
try {
  browser = await chromium.launch({ headless: true });
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const scheme of ['light', 'dark']) for (const accent of ['#7c5ce7', '#2459a8']) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.setContent(`<link rel="stylesheet" href="${origin}/typora/lucy-${scheme}.css"><style>:root{--lucy-accent:${accent}}</style><main id="write"><h1>Generated theme fixture</h1><h4 id="heading">A readable small heading</h4><p><span id="metadata" class="md-meta">Metadata remains readable</span></p><p><code id="code">const result = true</code></p><pre class="md-fences"><span class="cm-s-inner"><span id="comment" class="cm-comment">A source comment</span><span id="number" class="cm-number">123</span></span></pre><p><span id="struck"><del>Removed authored text</del></span></p></main>`);
    await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--lucy-background').trim() !== '');
    const values = await page.evaluate(() => {
      function pixel(color) { const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const context = canvas.getContext('2d'); context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data]; }
      const lum = rgb => rgb.slice(0, 3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((n, value, index) => n + value * [.2126, .7152, .0722][index], 0);
      return ['heading', 'metadata', 'code', 'comment', 'number'].map(id => {
        const node = document.getElementById(id), style = getComputedStyle(node); let parent = node, background;
        while (parent) { background = pixel(getComputedStyle(parent).backgroundColor); if (background[3] !== 0) break; parent = parent.parentElement; }
        if (!background || background[3] === 0) background = [255, 255, 255, 255];
        let foreground = pixel(style.color); const alpha = foreground[3] / 255;
        foreground = foreground.map((value, index) => index < 3 ? value * alpha + background[index] * (1 - alpha) : value);
        const a = lum(foreground), b = lum(background);
        return { id, foreground, background, contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
      });
    });
    for (const value of values) assert(value.contrast >= 4.5, `${scheme} ${accent} ${value.id}: ${value.contrast}`);
    if (output) await page.screenshot({ path: join(output, `typora-${scheme}-${accent.slice(1)}.png`), fullPage: true });
    results.push({ scheme, accent, values }); await page.close();
  }
  if (output) await writeFile(join(output, 'contrast.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify({ fixtures: results.length, minimumContrast: Math.min(...results.flatMap(value => value.values.map(value => value.contrast))) }));
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
