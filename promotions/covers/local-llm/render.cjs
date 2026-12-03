// Render the two cover posters at native size.
// Usage: node promotions/covers/local-llm/render.cjs
const puppeteer = require('puppeteer');
const path = require('path');
const { pathToFileURL } = require('node:url');
const { mkdirSync } = require('node:fs');

const targets = [
  ['#cover-xhs', 'cover-xhs.png'],
  ['#cover-wide', 'cover-wide.png'],
];

(async () => {
  const outDir = path.join(__dirname, 'output');
  mkdirSync(outDir, { recursive: true });
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--force-device-scale-factor=1', '--hide-scrollbars', '--force-color-profile=srgb'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1400, height: 1600, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(__dirname, 'index.html')).href, {
    waitUntil: 'networkidle0',
    timeout: 60000,
  });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 400));

  for (const [sel, name] of targets) {
    const el = await page.$(sel);
    if (!el) {
      console.error('MISSING', sel);
      process.exitCode = 1;
      continue;
    }
    await el.screenshot({ path: path.join(outDir, name) });
    const box = await el.boundingBox();
    console.log(name, Math.round(box.width) + 'x' + Math.round(box.height));
  }
  await browser.close();
})();
