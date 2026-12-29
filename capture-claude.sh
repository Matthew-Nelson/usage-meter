#!/bin/bash
# Reads Claude Code's status line JSON on stdin and saves its rate-limit windows.
# Prints nothing: stdout belongs to the status line that calls this.

out="${USAGE_METER_FILE:-$HOME/.claude/usage-meter.json}"
tmp="$out.$$"
prev=$(jq -c . "$out" 2>/dev/null)

# Every open session runs this, and an idle one can report old numbers. Usage only
# rises within a window, so keep the reading with the latest reset, then the highest %.
jq -c --argjson prev "${prev:-null}" '
  def newest($old; $new):
    if $new == null then $old
    elif $old == null or [$new.resets_at, $new.used_percentage] >= [$old.resets_at, $old.used_percentage]
    then {used_percentage: $new.used_percentage, resets_at: $new.resets_at, updated_at: (now | floor)}
    else $old end;
  .rate_limits // empty
  | {five_hour: newest($prev.five_hour; .five_hour), seven_day: newest($prev.seven_day; .seven_day)}
' > "$tmp" 2>/dev/null

# Rename so the app never reads a half-written file.
if [ -s "$tmp" ]; then mv "$tmp" "$out"; else rm -f "$tmp"; fi
