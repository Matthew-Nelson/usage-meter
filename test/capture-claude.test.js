const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const script = path.join(__dirname, '..', 'capture-claude.sh');

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-meter-'));
  const file = path.join(dir, 'usage.json');
  return {
    dir,
    file,
    capture(input) {
      return execFileSync('bash', [script], {
        input: JSON.stringify(input),
        env: { ...process.env, USAGE_METER_FILE: file },
        encoding: 'utf8',
      });
    },
    read: () => JSON.parse(fs.readFileSync(file, 'utf8')),
  };
}
const limits = (five, week) => ({ rate_limits: { five_hour: five, seven_day: week } });
const win = (used_percentage, resets_at) => ({ used_percentage, resets_at });

test('saves both windows, prints nothing, leaves no temp file', () => {
  const s = setup();
  assert.equal(s.capture(limits(win(12.5, 1000), win(40, 9000))), '');
  assert.equal(s.read().five_hour.used_percentage, 12.5);
  assert.equal(s.read().seven_day.resets_at, 9000);
  assert.deepEqual(fs.readdirSync(s.dir), ['usage.json']);
});

test('no rate_limits leaves the last reading alone', () => {
  const s = setup();
  s.capture(limits(win(12, 1000), win(40, 9000)));
  const before = s.read();
  assert.equal(s.capture({ model: {} }), '');
  assert.deepEqual(s.read(), before);
  assert.deepEqual(fs.readdirSync(s.dir), ['usage.json']);
});

test('an idle session cannot overwrite a newer reading', () => {
  const s = setup();
  s.capture(limits(win(50, 2000), win(40, 9000)));
  s.capture(limits(win(20, 2000), win(41, 9000)));
  assert.equal(s.read().five_hour.used_percentage, 50);
  assert.equal(s.read().seven_day.used_percentage, 41);
  s.capture(limits(win(90, 1000), undefined));
  assert.equal(s.read().five_hour.used_percentage, 50);
});

test('a new window replaces a fuller old one', () => {
  const s = setup();
  s.capture(limits(win(95, 1000), win(40, 9000)));
  s.capture(limits(win(1, 2000), win(40, 9000)));
  assert.equal(s.read().five_hour.used_percentage, 1);
});

test('recovers from a corrupt file', () => {
  const s = setup();
  fs.writeFileSync(s.file, '{oops');
  s.capture(limits(win(5, 1000), win(6, 9000)));
  assert.equal(s.read().five_hour.used_percentage, 5);
});
