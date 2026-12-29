const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readAntigravity } = require('../antigravity');

function fakeAgy(body) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'usage-meter-')), 'agy');
  fs.writeFileSync(file, `#!/bin/bash\n${body}\n`, { mode: 0o755 });
  return file;
}
const reply = (buckets) =>
  fakeAgy(`echo '${JSON.stringify({ command: { data: { groups: [{ name: 'Gemini Models', buckets }] } } })}'`);

test('turns the remaining fraction into percent used, with no 5-hour window', async () => {
  const command = reply([{ id: 'gemini-weekly', remaining_fraction: 0.75, reset_time: '2027-01-01T16:06:42Z' }]);
  const usage = await readAntigravity({ command });
  assert.equal(usage.seven_day.used_percentage, 25);
  assert.equal(usage.seven_day.resets_at, Date.UTC(2027, 0, 1, 16, 6, 42) / 1000);
  assert.equal('five_hour' in usage, false);
});

test('a missing bucket or fraction is unavailable, not a guess', async () => {
  assert.deepEqual(await readAntigravity({ command: reply([]) }), { seven_day: null });
  assert.deepEqual(await readAntigravity({ command: reply([{ id: 'gemini-weekly' }]) }), { seven_day: null });
});

test('reports a missing CLI, a failure, a hang, and a changed format', async () => {
  await assert.rejects(readAntigravity({ command: '/nonexistent/agy' }), /not found/);
  await assert.rejects(readAntigravity({ command: fakeAgy('echo "not signed in" >&2; exit 1') }), /not signed in/);
  await assert.rejects(readAntigravity({ command: fakeAgy('exec sleep 5'), timeoutMs: 200 }), /did not respond/);
  await assert.rejects(readAntigravity({ command: fakeAgy('echo hello') }), /unexpected reply/);
});
