const { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, Tray } = require('electron');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { readAntigravity } = require('./antigravity');
const { readCodex } = require('./codex');
const { iconBitmap } = require('./icon');
const { currentPercent } = require('./mood.mjs');

const CLAUDE_FILE = path.join(os.homedir(), '.claude', 'usage-meter.json');
const REFRESH_MS = 5 * 60 * 1000;
const WIDTH = 300;

let tray;
let panel;
let hiddenAt = 0;
let refreshing = false;
const usage = {
  claude: { windows: null, error: null },
  codex: { windows: null, error: null },
  antigravity: { windows: null, error: null },
};

function drawIcon() {
  const now = Date.now() / 1000;
  // Antigravity's free plan has only a weekly window.
  const shown = [
    usage.claude.windows?.five_hour,
    usage.codex.windows?.five_hour,
    usage.antigravity.windows?.seven_day,
  ];
  const { pixels, options } = iconBitmap(shown.map((w) => currentPercent(w, now)));
  const image = nativeImage.createFromBitmap(pixels, options);
  image.setTemplateImage(true);
  return image;
}

async function readClaude() {
  try {
    return JSON.parse(await fs.readFile(CLAUDE_FILE, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') throw new Error('No reading yet. Use Claude Code once.');
    throw err;
  }
}

// On failure keep the last good windows; their updated time shows how old they are.
async function update(name, read) {
  try {
    usage[name] = { windows: await read(), error: null };
  } catch (err) {
    usage[name] = { windows: usage[name].windows, error: err.message };
  }
  panel.webContents.send('usage', usage);
  tray.setImage(drawIcon());
}

async function refresh() {
  if (refreshing) return;
  refreshing = true;
  await Promise.all([
    update('claude', readClaude),
    update('codex', readCodex),
    update('antigravity', readAntigravity),
  ]);
  refreshing = false;
}

function togglePanel(_event, iconBounds) {
  // Clicking the icon blurs the panel first, so without this the click would reopen it.
  if (panel.isVisible() || Date.now() - hiddenAt < 200) {
    panel.hide();
    return;
  }
  const { workArea } = screen.getDisplayMatching(iconBounds);
  const centered = Math.round(iconBounds.x + iconBounds.width / 2 - WIDTH / 2);
  const x = Math.min(centered, workArea.x + workArea.width - WIDTH - 8);
  panel.setPosition(x, workArea.y + 4);
  panel.show();
  refresh();
}

if (!app.requestSingleInstanceLock()) app.quit();

app.whenReady().then(() => {
  app.dock.hide();

  panel = new BrowserWindow({
    width: WIDTH,
    height: 300,
    show: false,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    vibrancy: 'menu',
    visualEffectState: 'active',
    webPreferences: { preload: path.join(__dirname, 'preload.js') },
  });
  panel.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  panel.on('blur', () => {
    hiddenAt = Date.now();
    panel.hide();
  });
  // Page visibility is wrong for a window created hidden, so tell the page directly.
  panel.on('show', () => panel.webContents.send('open', true));
  panel.on('hide', () => panel.webContents.send('open', false));
  ipcMain.on('height', (_event, height) => panel.setContentSize(WIDTH, height));
  panel.webContents.on('did-finish-load', refresh);
  panel.loadFile('index.html');

  tray = new Tray(drawIcon());
  tray.setToolTip('Claude, Codex and Antigravity usage');
  tray.on('click', togglePanel);
  tray.on('right-click', () =>
    tray.popUpContextMenu(Menu.buildFromTemplate([{ label: 'Quit Usage Meter', role: 'quit' }])));

  setInterval(refresh, REFRESH_MS);
});
