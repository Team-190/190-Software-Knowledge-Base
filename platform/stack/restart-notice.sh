#!/bin/sh
# Warns everyone in the IDE that the server is about to restart, and waits for them: the IDE counts
# down, saves, and sends them back to the knowledge base. Waits only if someone was told.
#   restart-notice.sh <state folder> [reason] [seconds]
# The server's /api/local/restart-notice only answers this computer, with the token it writes to
# <state folder>/local-token. If the server isn't up (or is still being set up), there's nobody to tell.
state="${1:?usage: restart-notice.sh <state folder> [reason] [seconds]}"
reason="${2:-an update}"
seconds="${3:-15}"
token="$(cat "$state/local-token" 2>/dev/null)" || token=""
connected=0
if [ -n "$token" ]; then
  reply="$(curl -fsS -m 5 -X POST http://localhost:8787/api/local/restart-notice \
    -H "x-local-token: $token" -H 'content-type: application/json' \
    -d "{\"seconds\":$seconds,\"reason\":\"$reason\"}" 2>/dev/null)" || reply=""
  connected="$(printf '%s' "$reply" | sed -n 's/.*"connected":\([0-9]*\).*/\1/p')"
fi
if [ "${connected:-0}" -gt 0 ]; then
  echo "auto-update: restarting for $reason in $seconds s; told $connected open IDE(s)"
  sleep "$seconds"
else
  echo "auto-update: restarting for $reason (nobody in the IDE)"
fi
