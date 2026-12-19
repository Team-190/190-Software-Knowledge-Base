#!/usr/bin/env bash
# Rewrites <track>/port-fixes.patch as the difference between a fresh raw port and the track's
# current final-src (edit final-src by hand, then run this), then checks the port reproduces it.
#   training/tools/regen-patch.sh <track>
# 2025 tracks (port.json has the source "commit") use port-2k25-robot.sh, 2026 tracks port-2k26-robot.sh.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
track="$1"; dir="$here/../$track"
port="$here/port-2k26-robot.sh"
python3 -c "import json,sys;sys.exit(0 if 'commit' in json.load(open('$dir/port.json')) else 1)" && port="$here/port-2k25-robot.sh"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
OUT="$tmp/a" "$port" "$track" --raw > /dev/null
cp -r "$dir/final-src" "$tmp/b"
(cd "$tmp" && diff -ruN a b > "$dir/port-fixes.patch") || true
cp -r "$dir/final-src" "$tmp/keep"
rm -rf "$dir/final-src"
"$port" "$track" > /dev/null
if diff -r "$tmp/keep" "$dir/final-src" > /dev/null; then
  echo "$track: port-fixes.patch rewritten ($(grep -c '^+++ ' "$dir/port-fixes.patch") files); port reproduces final-src"
else
  diff -rq "$tmp/keep" "$dir/final-src" | head -5
  rm -rf "$dir/final-src"; cp -r "$tmp/keep" "$dir/final-src"
  echo "$track: port does NOT reproduce final-src (final-src restored)"; exit 1
fi
