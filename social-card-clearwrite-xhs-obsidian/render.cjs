// Export each .poster node to output/ at its native 1080x1440 size.
const puppeteer = require('puppeteer');
const path = require('path');

const targets = [
  ['#xhs-01', 'xhs-01-cover.png'],
  ['#xhs-02', 'xhs-02-forget.png'],
  ['#xhs-03', 'xhs-03-refine.png'],
  ['#xhs-04', 'xhs-04-markdown.png'],
  ['#xhs-05', 'xhs-05-practice.png'],
  ['#xhs-06', 'xhs-06-handbook.png'],
  ['#xhs-07', 'xhs-07-loop.png'],
  ['#xhs-08', 'xhs-08-closing.png'],
];

(async () => {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--force-device-scale-factor=1', '--hide-scrollbars'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1600, deviceScaleFactor: 1 });
  await page.goto('file://' + path.resolve(__dirname, 'index.html'), { waitUntil: 'networkidle0', timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await new Promise(r => setTimeout(r, 600));
  for (const [sel, name] of targets) {
    const el = await page.$(sel);
    if (!el) { console.error('MISSING', sel); process.exitCode = 1; continue; }
    await el.screenshot({ path: path.resolve(__dirname, 'output', name) });
    const box = await el.boundingBox();
    console.log(name, Math.round(box.width) + 'x' + Math.round(box.height));
  }
  await browser.close();
})();