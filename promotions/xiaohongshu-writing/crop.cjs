// Crop source product screenshots to the regions each card page needs.
// Source pixels are preserved (no resize, no redraw).
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

const jobs = [
  // Refine: input sentence + Evaluate + Correction + More natural cards
  { src: '../wechat-illustrated/images/refine.png', out: '../shared/shot-refine.png', x: 390, y: 440, w: 1750, h: 1040 },
  // Practice: score header + prompt + your/corrected/reference answers
  { src: '../shared/04-sentence-practice.png', out: '../shared/shot-practice.png', x: 0, y: 40, w: 1728, h: 680 },
  // Overview: saved material + performance snapshot + trend/error charts
  { src: '../shared/06-overview.png', out: 'assets/shot-overview.png', x: 0, y: 300, w: 2538, h: 1400 },
];

(async () => {
  for (const j of jobs) {
    const img = await loadImage(path.join(__dirname, j.src));
    const canvas = createCanvas(j.w, j.h);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, -j.x, -j.y);
    fs.writeFileSync(path.join(__dirname, j.out), canvas.toBuffer('image/png'));
    console.log(j.out, j.w + 'x' + j.h);
  }
})();
