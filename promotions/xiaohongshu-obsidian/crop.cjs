// Crop source product screenshots to the regions each card page needs.
// Source pixels are preserved (no resize, no redraw).
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const fs = require('fs');
const path = require('path');

(async () => {
  const img = await loadImage(path.join(__dirname, '../shared/06-overview.png'));
  const canvas = createCanvas(2538, 1360);
  canvas.getContext('2d').drawImage(img, 0, -300);
  fs.writeFileSync(path.join(__dirname, 'assets/shot-overview.png'), canvas.toBuffer('image/png'));
  console.log('shot-overview.png 2538x1360');
})();
