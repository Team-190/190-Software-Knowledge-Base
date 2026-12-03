#!/usr/bin/env bash
# Re-runs a 2k25-Robot-Code robot's port from scratch (port_2k25.py), then that track's GompeiLib
# rebuild (<track>/port-fixes.patch).
#   training/tools/port-2k25-robot.sh <track dir under training/>
#   e.g. training/tools/port-2k25-robot.sh poot
# The source commit and robot come from <track>/port.json. Needs a local clone of 2k25-Robot-Code
# (override with SRC); the commit is read with `git archive`, so the checked-out branch doesn't matter.
# With --raw, stops after port_2k25.py (use it to regenerate the patch: diff -ruN raw final-src).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
track="$1"; raw="${2:-}"
src="${SRC:-$HOME/Documents/Development/FRC/FRC-190/2k25-Robot-Code}"
read -r robot commit reuse deployfrom < <(python3 -c "import json;d=json.load(open('$here/../$track/port.json'));print(d['robot'],d['commit'],d.get('reuseFixesFrom',''),d.get('deployFrom',''))")
out="$here/../$track/final-src"
[ "$raw" = "--raw" ] && out="${OUT:?set OUT to where the raw port should go}"
tree="$(mktemp -d)"; trap 'rm -rf "$tree"' EXIT
git -C "$src" archive "$commit" | tar -x -C "$tree"
rm -rf "$out"
python3 "$here/port_2k25.py" "$tree" "$robot" "$out" ${reuse:+--reuse-fixes-from "$reuse"} ${deployfrom:+--deploy-from "$deployfrom"}
if [ "$raw" != "--raw" ] && [ -f "$here/../$track/port-fixes.patch" ]; then
  (cd "$out" && patch -s -p1 < ../port-fixes.patch)
fi
