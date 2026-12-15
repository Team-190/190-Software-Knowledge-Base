#!/usr/bin/env bash
# Elastic (the drive team dashboard) for the browser: its own web build from the GitHub release pinned
# in training/toolchain.json, plus bridge.js, into platform/elastic-web/dist. The site serves it at
# /elastic/ and the training IDE shows it as a tool (src/components/training/ide/ElasticPane.tsx).
#
# Elastic is MIT licensed (Gold87 and contributors); its LICENSE ships in dist/. It isn't patched or rebuilt:
# bridge.js runs before it and points its NetworkTables websocket at the student's simulator.
#
# Needs: curl, python3, node.
# Usage: platform/elastic-web/build.sh            # then copy dist/ to static/elastic/
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo_root="$(cd "$here/../.." && pwd)"
pin() { node -p "require('$repo_root/training/toolchain.json').elastic.$1"; }
repo="$(pin repo)" tag="$(pin tag)" sha="$(pin sha256)"
zip="$here/.download/Elastic-Web-$tag.zip"
dist="$here/dist"

mkdir -p "$here/.download"
if ! echo "$sha  $zip" | sha256sum -c --status 2>/dev/null; then
  curl -fsSL --retry 3 -o "$zip" "https://github.com/$repo/releases/download/$tag/Elastic-Web.zip"
  echo "$sha  $zip" | sha256sum -c --quiet -
fi
rm -rf "$dist"
mkdir -p "$dist"
python3 -I -m zipfile -e "$zip" "$dist"
[ -f "$dist/index.html" ] || { echo "Elastic-Web.zip has no index.html at its top level" >&2; exit 1; }
curl -fsSL --retry 3 -o "$dist/LICENSE-Elastic.txt" "https://raw.githubusercontent.com/$repo/$tag/LICENSE"
cp "$here/bridge.js" "$dist/frc190-bridge.js"
# Served from /elastic/, and the bridge has to run before Flutter starts.
python3 -I - "$dist/index.html" <<'PY'
import re, sys
p = sys.argv[1]
s = open(p, encoding="utf-8").read()
s = re.sub(r'\s*<base href="[^"]*">', "", s)
s, n = re.subn(r"<head>", '<head>\n  <base href="/elastic/">\n  <script src="frc190-bridge.js"></script>', s, count=1)
assert n == 1, "no <head> in Elastic's index.html"
open(p, "w", encoding="utf-8").write(s)
PY
echo "Built $dist ($(du -sh "$dist" | cut -f1)) from $repo@$tag"
