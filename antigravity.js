const { execFile } = require('node:child_process');

// The free plan has no 5-hour window, so there is no five_hour key at all: null
// would mean the window exists but has no reading.
function toWindows(reply) {
  const bucket = reply.command.data.groups
    .flatMap((group) => group.buckets)
    .find(({ id }) => id === 'gemini-weekly');
  if (bucket?.remaining_fraction === undefined) return { seven_day: null };
  return {
    seven_day: {
      used_percentage: (1 - bucket.remaining_fraction) * 100,
      resets_at: Math.floor(Date.parse(bucket.reset_time) / 1000),
      updated_at: Math.floor(Date.now() / 1000),
    },
  };
}

function readAntigravity({ command = 'agy', timeoutMs = 20_000 } = {}) {
  // Without --log-file, every call leaves a new log in ~/.gemini.
  const args = ['--log-file', '/dev/null', 'usage', '--json'];
  return new Promise((resolve, reject) => {
    execFile(command, args, { timeout: timeoutMs }, (err, stdout, stderr) => {
      if (err?.code === 'ENOENT') reject(new Error('Antigravity CLI not found'));
      else if (err?.killed) reject(new Error('Antigravity did not respond'));
      else if (err) reject(new Error(stderr.trim().split('\n')[0] || 'Antigravity usage failed'));
      else {
        try {
          resolve(toWindows(JSON.parse(stdout)));
        } catch {
          reject(new Error('Antigravity sent an unexpected reply'));
        }
      }
    });
  });
}

module.exports = { readAntigravity };
