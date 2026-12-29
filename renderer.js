const root = document.querySelector('main');
let latest = { claude: { windows: null, error: null }, codex: { windows: null, error: null } };

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...children);
  return node;
}

function duration(seconds) {
  const minutes = Math.ceil(seconds / 60);
  const d = Math.floor(minutes / 1440);
  const h = Math.floor((minutes % 1440) / 60);
  const m = minutes % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

function windowRow(label, w, now) {
  let value = 'Unavailable';
  let note = 'No reading for this window';
  let percent = 0;
  if (w && w.resets_at <= now) {
    note = 'Window has reset. Waiting for a new reading';
  } else if (w) {
    percent = w.used_percentage;
    value = `${Math.round(percent)}% used`;
    note = `Resets in ${duration(w.resets_at - now)}`;
  }
  const fill = el('div', `fill ${percent >= 90 ? 'full' : percent >= 75 ? 'warn' : ''}`);
  fill.style.width = `${Math.min(percent, 100)}%`;
  return el('div', 'window',
    el('div', 'row', el('span', '', label), el('span', '', value)),
    el('div', 'track', fill),
    el('div', 'muted', note));
}

function provider(name, { windows, error }, now) {
  const times = [windows?.five_hour, windows?.seven_day].filter(Boolean).map((w) => w.updated_at);
  const age = now - Math.max(...times);
  const updated = !times.length ? '' : age < 60 ? 'Updated just now' : `Updated ${duration(age)} ago`;
  const section = el('section', '',
    el('header', '', el('h1', '', name), el('span', 'muted', updated)),
    windowRow('5-hour', windows?.five_hour, now),
    windowRow('Weekly', windows?.seven_day, now));
  if (error) section.append(el('p', 'error', error));
  return section;
}

function render() {
  const now = Date.now() / 1000;
  root.replaceChildren(provider('Claude', latest.claude, now), provider('Codex', latest.codex, now));
  window.meter.setHeight(Math.ceil(root.getBoundingClientRect().height));
}

window.meter.onUsage((usage) => { latest = usage; render(); });
setInterval(render, 30_000);
render();
