import { createMascot } from './mascot.mjs';
import { currentPercent, moodFor } from './mood.mjs';

const root = document.querySelector('main');
const template = document.querySelector('template');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function createCard(id, name, kind, color) {
  const section = template.content.cloneNode(true).querySelector('section');
  section.classList.add(id);
  section.querySelector('h1').textContent = name;
  root.append(section);
  const canvas = section.querySelector('canvas');
  return { id, section, canvas, mascot: createMascot(canvas, kind, color) };
}

const cards = [
  createCard('claude', 'Claude', 'star', '#f0764f'),
  createCard('codex', 'Codex', 'gem', '#22c3ae'),
  createCard('antigravity', 'Antigravity', 'planet', '#9b7bff'),
];
let latest = Object.fromEntries(cards.map(({ id }) => [id, { windows: null, error: null }]));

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
  const percent = currentPercent(w, now);
  let value = 'Unavailable';
  let note = 'No reading for this window';
  if (percent !== null) {
    value = `${Math.round(percent)}% used`;
    note = `Resets in ${duration(w.resets_at - now)}`;
  } else if (w) {
    note = 'Window has reset. Waiting for a new reading';
  }
  const fill = el('div', 'fill');
  fill.style.width = `${Math.min(percent ?? 0, 100)}%`;
  return el('div', 'window',
    el('div', 'row', el('span', '', label), el('span', '', value)),
    el('div', 'track', fill),
    el('div', 'muted', note));
}

function moodLabel({ name, wakesAt }, now) {
  if (name === 'asleep') return `Asleep for ${duration(wakesAt - now)}`;
  return { calm: 'Feeling good', worried: 'Running low', unknown: 'No reading' }[name];
}

function updatedLabel(windows, now) {
  const times = [windows?.five_hour, windows?.seven_day].filter(Boolean).map((w) => w.updated_at);
  if (!times.length) return '';
  const age = now - Math.max(...times);
  return age < 60 ? 'Updated just now' : `Updated ${duration(age)} ago`;
}

function render() {
  const now = Date.now() / 1000;
  for (const { id, section, mascot } of cards) {
    const { windows, error } = latest[id];
    const mood = moodFor(windows, now);
    mascot.setMood(mood.name);
    section.classList.toggle('asleep', mood.name === 'asleep');
    section.querySelector('.mood').textContent = moodLabel(mood, now);
    section.querySelector('.updated').textContent = updatedLabel(windows, now);
    const rows = [windowRow('Weekly', windows?.seven_day, now)];
    if (!windows || 'five_hour' in windows) rows.unshift(windowRow('5-hour', windows?.five_hour, now));
    section.querySelector('.windows').replaceChildren(...rows);
    section.querySelector('.error').textContent = error ?? '';
  }
  window.meter.setHeight(Math.ceil(root.getBoundingClientRect().height));
  if (reducedMotion.matches) drawStill();
}

const STRAIGHT_AHEAD = { x: 0, y: 0 };
let cursor = null;
let frameId = null;
let lastFrame = 0;

function lookAt(canvas) {
  if (!cursor) return STRAIGHT_AHEAD;
  const box = canvas.getBoundingClientRect();
  const clamp = (v) => Math.max(-1, Math.min(1, v / 150));
  return {
    x: clamp(cursor.x - box.x - box.width / 2),
    y: clamp(cursor.y - box.y - box.height / 2),
  };
}

function drawStill() {
  // A long step at time zero lands every eased value on its target.
  for (const { mascot } of cards) mascot.frame(0, 10, STRAIGHT_AHEAD);
}

function animate(ms) {
  const dt = Math.min((ms - lastFrame) / 1000, 0.05);
  lastFrame = ms;
  for (const { canvas, mascot } of cards) mascot.frame(ms / 1000, dt, lookAt(canvas));
  frameId = requestAnimationFrame(animate);
}

function setOpen(open) {
  document.body.classList.toggle('closed', !open);
  cancelAnimationFrame(frameId);
  if (!open) return;
  render();
  if (reducedMotion.matches) return;
  for (const { mascot } of cards) mascot.twirl();
  frameId = requestAnimationFrame(animate);
}

addEventListener('mousemove', (event) => { cursor = event; });
document.documentElement.addEventListener('mouseleave', () => { cursor = null; });
window.meter.onUsage((usage) => { latest = usage; render(); });
window.meter.onOpen(setOpen);
setInterval(render, 30_000);
setOpen(false);
render();
// Compiles the shaders now, so the first opening spin isn't blank.
drawStill();
