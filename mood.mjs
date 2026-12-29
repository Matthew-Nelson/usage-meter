const isCurrent = (w, now) => Boolean(w) && w.resets_at > now;

export function currentPercent(w, now) {
  return isCurrent(w, now) ? w.used_percentage : null;
}

// Either window can block you, so the fuller one sets the mood.
export function moodFor(windows, now) {
  const current = [windows?.five_hour, windows?.seven_day].filter((w) => isCurrent(w, now));
  if (!current.length) return { name: 'unknown', wakesAt: null };

  const full = current.filter((w) => w.used_percentage >= 100);
  if (full.length) return { name: 'asleep', wakesAt: Math.max(...full.map((w) => w.resets_at)) };

  const highest = Math.max(...current.map((w) => w.used_percentage));
  return { name: highest >= 75 ? 'worried' : 'calm', wakesAt: null };
}
