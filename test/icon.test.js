const { test } = require('node:test');
const assert = require('node:assert/strict');
const { iconBitmap } = require('../icon');

function row(percents, y) {
  const { pixels, options } = iconBitmap(percents);
  return Array.from({ length: options.width }, (_, x) => pixels[(y * options.width + x) * 4 + 3]);
}
const filled = (alphas) => alphas.filter((a) => a === 255).length;

test('each bar fills in proportion to its own percent', () => {
  assert.equal(filled(row([50, 100], 8)), 14);
  assert.equal(filled(row([50, 100], 20)), 28);
  assert.equal(filled(row([0, 130], 8)), 0);
  assert.equal(filled(row([0, 130], 20)), 28);
});

test('no reading looks different from 0%', () => {
  assert.notDeepEqual(row([null, 0], 8), row([0, 0], 8));
});
