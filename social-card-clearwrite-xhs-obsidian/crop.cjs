// Crop source product screenshots to the regions each card page needs.
// Source pixels are preserved (no resize, no redraw).
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const SRC = path.resolve(__dirname, '../clearwrite-illustrated/images');
const OUT = path.resolve(__dirname, 'assets');

const jobs = [
  // Refine: input sentence + Evaluate + Correction + More natural cards
  { src: 'refine.png', out: 'shot-refine.png', x: 390, y: 440, w: 1750, h: 1040 },
  // Practice: score header + prompt + your/corrected/reference answers
  { src: 'practice.png', out: 'shot-practice.png', x: 0, y: 40, w: 1728, h: 680 },
  // Overview: saved material + performance snapshot + trend/error charts
  { src: 'overview.png', out: 'shot-overview.png', x: 0, y: 300, w: 2538, h: 1360 },
];

(async () => {
  for (const j of jobs) {
    const img = await loadImage(path.join(SRC, j.src));
    const canvas = createCanvas(j.w, j.h);
    const ctx = canvas.getContext('2d');
    // 9-arg source-rect drawImage yields blank output with this canvas build;
    // crop by translating the full-size draw instead.
    ctx.drawImage(img, -j.x, -j.y);
    fs.writeFileSync(path.join(OUT, j.out), canvas.toBuffer('image/png'));
    console.log(j.out, j.w + 'x' + j.h);
  }
})();