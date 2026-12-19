#!/usr/bin/env bash
# Re-runs a 2k26-Robot-Code robot's port from scratch (port_2k26.py), then that track's hand fixes.
#   training/tools/port-2k26-robot.sh <robot dir under training/> [--raw]
#   e.g. training/tools/port-2k26-robot.sh turnover
# The robot package comes from <track>/port.json. Needs local checkouts of 2k26-Robot-Code and
# 2k26-SystemCore-Alpha (override with SRC / SCA).
# With --raw, stops after port_2k26.py and writes to $OUT (use it to regenerate the patch).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
track="$1"; raw="${2:-}"
robot="$(python3 -c "import json;print(json.load(open('$here/../$track/port.json'))['robot'])")"
src="${SRC:-$HOME/Documents/Development/FRC/FRC-190/2k26-Robot-Code}"
sca="${SCA:-$(mktemp -d)}"
if [ ! -d "$sca/src" ]; then
  git -C "$HOME/Documents/Development/FRC/FRC-190/2k26-SystemCore-Alpha" archive 31b458e | tar -x -C "$sca"
fi
reuse="$(python3 -c "import json;print(json.load(open('$here/../$track/port.json')).get('reuseFixesFrom',''))")"
out="$here/../$track/final-src"
[ "$raw" = "--raw" ] && out="${OUT:?set OUT to where the raw port should go}"
[ "$raw" = "--raw" ] && rm -rf "$out"
python3 "$here/port_2k26.py" "$src" "$sca" "$robot" "$out" ${reuse:+--reuse-fixes-from "$reuse"}
if [ "$raw" != "--raw" ] && [ -f "$here/../$track/port-fixes.patch" ]; then
  (cd "$out" && patch -s -p1 < ../port-fixes.patch)
fi
