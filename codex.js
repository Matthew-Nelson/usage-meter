const { spawn } = require('node:child_process');
const readline = require('node:readline');

// Match on duration: the protocol names the slots only "primary" and "secondary".
const FIVE_HOURS = 300;
const ONE_WEEK = 10080;

function toWindows({ primary, secondary }) {
  const pick = (minutes) => {
    const w = [primary, secondary].find((x) => x?.windowDurationMins === minutes);
    if (!w) return null;
    return {
      used_percentage: w.usedPercent,
      resets_at: w.resetsAt,
      updated_at: Math.floor(Date.now() / 1000),
    };
  };
  return { five_hour: pick(FIVE_HOURS), seven_day: pick(ONE_WEEK) };
}

function readCodex({ command = 'codex', timeoutMs = 20_000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'] });
    const finish = (settle, value) => {
      clearTimeout(timer);
      child.kill();
      settle(value);
    };
    const timer = setTimeout(() => finish(reject, new Error('Codex did not respond')), timeoutMs);

    child.on('error', (err) =>
      finish(reject, err.code === 'ENOENT' ? new Error('Codex CLI not found') : err));
    child.on('exit', () => finish(reject, new Error('Codex exited without answering')));
    // A child that dies early breaks the pipe; 'exit' already reports that.
    child.stdin.on('error', () => {});

    readline.createInterface({ input: child.stdout }).on('line', (line) => {
      const message = JSON.parse(line);
      if (message.id !== 2) return;
      if (message.error) finish(reject, new Error(message.error.message));
      else finish(resolve, toWindows(message.result.rateLimits));
    });

    const send = (message) => child.stdin.write(JSON.stringify(message) + '\n');
    send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'usage-meter', version: '0.1.0' } } });
    send({ method: 'initialized' });
    send({ id: 2, method: 'account/rateLimits/read' });
  });
}

module.exports = { readCodex };
