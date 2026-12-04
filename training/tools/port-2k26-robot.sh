#!/usr/bin/env bash
# Re-runs a 2k26-Robot-Code robot's port from scratch (port_2k26.py), then that track's hand fixes.
#   training/tools/port-2k26-robot.sh <robot dir under training/> <robot package>
#   e.g. training/tools/port-2k26-robot.sh turnover v2_Turnover
# Needs local checkouts of 2k26-Robot-Code and 2k26-SystemCore-Alpha (override with SRC / SCA).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
track="$1"; robot="$2"
src="${SRC:-$HOME/Documents/Development/FRC/FRC-190/2k26-Robot-Code}"
sca="${SCA:-$(mktemp -d)}"
if [ ! -d "$sca/src" ]; then
  git -C "$HOME/Documents/Development/FRC/FRC-190/2k26-SystemCore-Alpha" archive 31b458e | tar -x -C "$sca"
fi
reuse="$(python3 -c "import json;print(json.load(open('$here/../$track/port.json')).get('reuseFixesFrom',''))")"
python3 "$here/port_2k26.py" "$src" "$sca" "$robot" "$here/../$track/final-src" ${reuse:+--reuse-fixes-from "$reuse"}
if [ -f "$here/../$track/port-fixes.patch" ]; then
  (cd "$here/../$track/final-src" && patch -s -p1 < ../port-fixes.patch)
fi
