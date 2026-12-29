const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readCodex } = require('../codex');

function fakeCodex(body) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'usage-meter-')), 'codex');
  fs.writeFileSync(file, `#!/bin/bash\n${body}\n`, { mode: 0o755 });
  return file;
}
const reply = (message) => fakeCodex(`echo '{"id":1,"result":{}}'\necho '${JSON.stringify(message)}'\nsleep 5`);

test('maps windows by duration, not by slot', async () => {
  const command = reply({ id: 2, result: { rateLimits: {
    primary: { usedPercent: 18, windowDurationMins: 10080, resetsAt: 9000 },
    secondary: { usedPercent: 100, windowDurationMins: 300, resetsAt: 1000 },
  } } });
  const usage = await readCodex({ command });
  assert.equal(usage.five_hour.used_percentage, 100);
  assert.equal(usage.seven_day.used_percentage, 18);
  assert.equal(usage.seven_day.resets_at, 9000);
});

test('null windows stay null instead of becoming 0%', async () => {
  const command = reply({ id: 2, result: { rateLimits: { primary: null, secondary: null } } });
  assert.deepEqual(await readCodex({ command }), { five_hour: null, seven_day: null });
});

test('reports a server error', async () => {
  const command = reply({ id: 2, error: { code: -1, message: 'not logged in' } });
  await assert.rejects(readCodex({ command }), /not logged in/);
});

test('reports a missing CLI, an early exit, and a hang', async () => {
  await assert.rejects(readCodex({ command: '/nonexistent/codex' }), /not found/);
  await assert.rejects(readCodex({ command: fakeCodex('exit 1') }), /exited/);
  await assert.rejects(readCodex({ command: fakeCodex('sleep 5'), timeoutMs: 200 }), /did not respond/);
});
