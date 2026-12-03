// Export v2 deck: eight 1080x1440 posters into output/v2/.
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('node:url');

const targets = [
  ['#xhs-01', 'xhs-v2-01-cover.png'],
  ['#xhs-02', 'xhs-v2-02-pain.png'],
  ['#xhs-03', 'xhs-v2-03-refine.png'],
  ['#xhs-04', 'xhs-v2-04-express.png'],
  ['#xhs-05', 'xhs-v2-05-practice.png'],
  ['#xhs-06', 'xhs-v2-06-learning.png'],
  ['#xhs-07', 'xhs-v2-07-loop.png'],
  ['#xhs-08', 'xhs-v2-08-closing.png'],
];

(async () => {
  const outDir = path.join(__dirname, 'output', 'v2');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--force-device-scale-factor=1', '--hide-scrollbars'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1600, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(__dirname, 'index-v2.html')).href, {
    waitUntil: 'networkidle0',
    timeout: 60000,
  });
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 600));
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
