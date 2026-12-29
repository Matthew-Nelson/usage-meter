const { test } = require('node:test');
const assert = require('node:assert/strict');
const { currentPercent, moodFor } = require('../mood.mjs');

const NOW = 1000;
const win = (used_percentage, resets_at = 2000) => ({ used_percentage, resets_at });
const mood = (five_hour, seven_day) => moodFor({ five_hour, seven_day }, NOW);

test('the fuller window sets the mood', () => {
  assert.equal(mood(win(74), win(10)).name, 'calm');
  assert.equal(mood(win(75), win(10)).name, 'worried');
  assert.equal(mood(win(10), win(99)).name, 'worried');
});

test('sleeps until every full window has reset', () => {
  assert.deepEqual(mood(win(100, 2000), win(18, 9000)), { name: 'asleep', wakesAt: 2000 });
  assert.deepEqual(mood(win(100, 2000), win(100, 9000)), { name: 'asleep', wakesAt: 9000 });
});

test('expired and missing windows do not count', () => {
  assert.equal(mood(win(100, 1000), win(10)).name, 'calm');
  assert.equal(mood(win(100, 1000), null).name, 'unknown');
  assert.equal(moodFor(null, NOW).name, 'unknown');
  assert.equal(currentPercent(win(100, 1000), NOW), null);
  assert.equal(currentPercent(win(0), NOW), 0);
});
