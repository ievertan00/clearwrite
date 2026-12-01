// Exports ClearWrite brand and README vector SVGs to PNG bitmaps.
// Usage: node scripts/brand/render.mjs
// Sources: assets/brand/*.svg, assets/readme/*.svg (designed per DESIGN.md)
// Requires a Chrome/Chromium binary (PUPPETEER_EXECUTABLE_PATH or ~/.cache/puppeteer).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import puppeteer from "puppeteer";

const root = path.resolve(import.meta.dirname, "..", "..");
const brandDir = path.join(root, "assets", "brand");
const readmeDir = path.join(root, "assets", "readme");
fs.mkdirSync(brandDir, { recursive: true });
fs.mkdirSync(readmeDir, { recursive: true });

const readSvg = (p) => fs.readFileSync(p, "utf8");
const toDataUrl = (svg) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

function resolveChrome() {
  const explicit = process.env.PUPPETEER_EXECUTABLE_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;
  const found = [];
  const walk = (dir, depth) => {
    if (depth > 3 || !fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isFile() && /^(chrome\.exe|chrome|headless_shell|chrome-headless-shell\.exe)$/.test(entry.name)) {
        found.push(full);
      } else if (entry.isDirectory()) {
        walk(full, depth + 1);
      }
    }
  };
  walk(path.join(os.homedir(), ".cache", "puppeteer"), 0);
  return found.sort().at(-1);
}

async function renderSvgToPng(page, svgPath, width, height, outPath, { omitBackground = false, scale = 1 } = {}) {
  const svg = readSvg(svgPath);
  await page.setViewport({ width, height, deviceScaleFactor: scale });
  await page.setContent(
    `<!doctype html><html><body style="margin:0;background:transparent;"><img src="${toDataUrl(svg)}" width="${width}" height="${height}" style="display:block;"></body></html>`,
    { waitUntil: "load" },
  );
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: outPath,
    clip: { x: 0, y: 0, width, height },
    omitBackground,
  });
}

const executablePath = resolveChrome();
if (!executablePath) {
  throw new Error("No Chrome/Chromium found. Set PUPPETEER_EXECUTABLE_PATH or run npm install to download one.");
}

const browser = await puppeteer.launch({
  headless: true,
  executablePath,
  args: ["--no-sandbox", "--force-color-profile=srgb", "--font-render-hinting=none"],
});

try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("PAGEERROR:", e.message));

  const markPath = path.join(brandDir, "mark.svg");
  for (const size of [512, 192, 64, 42, 32, 16]) {
    await renderSvgToPng(page, markPath, size, size, path.join(brandDir, `mark-${size}.png`), { omitBackground: true });
  }
  await renderSvgToPng(page, path.join(brandDir, "mark-green.svg"), 512, 512, path.join(brandDir, "mark-green-512.png"), { omitBackground: true });
  await renderSvgToPng(page, path.join(brandDir, "mark-paper.svg"), 512, 512, path.join(brandDir, "mark-paper-512.png"), { omitBackground: true });
  await renderSvgToPng(page, path.join(brandDir, "logo.svg"), 1056, 256, path.join(brandDir, "logo.png"), { omitBackground: true });
  await renderSvgToPng(page, path.join(brandDir, "logo-dark.svg"), 1056, 256, path.join(brandDir, "logo-dark.png"), { omitBackground: true });
  await renderSvgToPng(page, path.join(brandDir, "brand-kit.svg"), 1440, 880, path.join(brandDir, "preview.png"), { scale: 2 });
  await renderSvgToPng(page, path.join(brandDir, "social-card.svg"), 1200, 630, path.join(brandDir, "social-card.png"));

  const readmeSpecs = [
    ["hero", 1600, 560],
    ["screens", 1600, 800],
    ["loop", 1600, 760],
    ["architecture", 1600, 640],
  ];
  for (const [name, w, h] of readmeSpecs) {
    for (const lang of ["zh", "en"]) {
      await renderSvgToPng(
        page,
        path.join(readmeDir, `${name}-${lang}.svg`),
        w,
        h,
        path.join(readmeDir, `${name}-${lang}.png`),
        { scale: 2 },
      );
    }
  }

  console.log("Exported ClearWrite brand and README PNG assets.");
} finally {
  await browser.close();
}
