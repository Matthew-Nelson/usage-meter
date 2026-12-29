# Usage Meter

A macOS menu bar app that shows how much of your Claude, Codex and Antigravity limits you've used, with a small 3D mascot for each.

<img src="docs/moods.gif" width="300" alt="The panel with three animated mascots: a calm coral starburst, a worried teal gem, and a sleeping purple planet">

| Mood | When |
|---|---|
| **Feeling good** | Every window is under 75% |
| **Running low** | A window is at 75% or more: faster spin, wobble, wide eyes |
| **Asleep** | A window is at 100%: gray, eyes closed, until it resets |

The menu bar icon is three small live bars: Claude 5-hour, Codex 5-hour, and Antigravity weekly.

<img src="docs/panel.png" width="600" alt="The panel in light and dark mode">

Images use sample data.

## Where the numbers come from

| Provider | Source | Windows |
|---|---|---|
| Claude | `rate_limits` in Claude Code's [status line data](https://code.claude.com/docs/en/statusline) | 5-hour, weekly |
| Codex | `codex app-server`, which Codex labels experimental in places | 5-hour, weekly |
| Antigravity | `agy usage --json` | Gemini weekly |

The app never reads your login tokens. Codex and Antigravity are asked through their own CLIs, using the login you already have. The app sends your usage nowhere.

## Setup

You need macOS, Node 22.12 or later, and whichever of the `claude`, `codex` and `agy` CLIs you use, signed in. A provider you don't have still gets a card, marked unavailable.

```bash
npm install
npm start
```

Click the icon to open the panel. Right-click it to quit.

### Claude

Claude Code passes usage to your status line script, so that script has to hand it on. This needs `jq` and a Claude subscription. Right after the line that reads stdin (`input=$(cat)`), add this with your own path:

```bash
printf '%s' "$input" | bash "/path/to/usage-meter/capture-claude.sh" >/dev/null 2>&1
```

If you don't have a status line script yet, the [Claude Code docs](https://code.claude.com/docs/en/statusline) show how to add one.

### Launch at login

Run this from the project folder. It assumes the CLIs are in `/opt/homebrew/bin`; if `which codex` or `which agy` says otherwise, change `PATH` to match.

```bash
cat > ~/Library/LaunchAgents/local.usage-meter.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>local.usage-meter</string>
  <key>ProgramArguments</key>
  <array>
    <string>$PWD/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron</string>
    <string>$PWD</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict><key>PATH</key><string>/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string></dict>
  <key>RunAtLoad</key><true/>
</dict>
</plist>
PLIST
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/local.usage-meter.plist
```

To undo it, run `launchctl bootout gui/$(id -u)/local.usage-meter` and delete the file.

## Good to know

- Codex and Antigravity refresh every 5 minutes and when you open the panel. Claude's numbers only change while Claude Code is running, so usage from elsewhere can lag.
- Within a window, the highest Claude reading wins, so an idle session can't overwrite a newer one. If your limit is reset early, Claude reads high until that window ends.
- Animation runs only while the panel is open, and respects Reduce Motion.

## Tests

```bash
npm test
```

This is a personal project, not affiliated with Anthropic, OpenAI or Google.
