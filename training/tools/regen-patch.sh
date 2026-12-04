#!/usr/bin/env bash
# Rewrites <track>/port-fixes.patch as the difference between a fresh raw port and the track's
# current final-src (edit final-src by hand, then run this), then checks the port reproduces it.
#   training/tools/regen-patch.sh <track>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
track="$1"; dir="$here/../$track"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
OUT="$tmp/a" "$here/port-2k25-robot.sh" "$track" --raw > /dev/null
cp -r "$dir/final-src" "$tmp/b"
(cd "$tmp" && diff -ruN a b > "$dir/port-fixes.patch") || true
cp -r "$dir/final-src" "$tmp/keep"
"$here/port-2k25-robot.sh" "$track" > /dev/null
if diff -r "$tmp/keep" "$dir/final-src" > /dev/null; then
  echo "$track: port-fixes.patch rewritten ($(grep -c '^+++ ' "$dir/port-fixes.patch") files); port reproduces final-src"
else
  rm -rf "$dir/final-src"; cp -r "$tmp/keep" "$dir/final-src"
  echo "$track: port does NOT reproduce final-src (final-src restored)"; exit 1
fi
