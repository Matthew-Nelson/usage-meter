const SIZE = 16;
const SCALE = 2;
const [LEFT, RIGHT, HEIGHT] = [1, 15, 3];
const TOPS = [2, 7, 12];
const [FILLED, TRACK, NO_READING] = [255, 90, 40];

// Black plus alpha, so macOS can tint it as a template image. Null means no reading.
function iconBitmap(percents) {
  const width = SIZE * SCALE;
  const pixels = Buffer.alloc(width * width * 4);
  percents.forEach((percent, i) => {
    const end = (LEFT + (RIGHT - LEFT) * Math.min(percent ?? 0, 100) / 100) * SCALE;
    const empty = percent === null ? NO_READING : TRACK;
    for (let y = TOPS[i] * SCALE; y < (TOPS[i] + HEIGHT) * SCALE; y++) {
      for (let x = LEFT * SCALE; x < RIGHT * SCALE; x++) {
        pixels[(y * width + x) * 4 + 3] = x < end ? FILLED : empty;
      }
    }
  });
  return { pixels, options: { width, height: width, scaleFactor: SCALE } };
}

module.exports = { iconBitmap };
