#!/usr/bin/env bash
# Builds AdvantageScope Lite (the browser build of AdvantageScope) at the tag pinned in
# training/toolchain.json, into platform/advantagescope-lite/dist. docker-compose runs it as the
# `ascope` service, and the tunnel routes ascope.frc190code.com to it.
#
# AdvantageScope is BSD-3-Clause licensed (Littleton Robotics, FRC 6328); its LICENSE ships in dist/.
#
# How: start from the official prebuilt Lite package for the tag (static assets, WebAssembly, docs,
# field and robot models, and lite_server.py with its one Python dependency), then replace its JS
# bundles with ones compiled from source plus one local patch. Building everything from source
# would also need Emscripten and a docs build, which is slow and not needed.
#
# The patch (nt-url-override.patch) adds an `nt` query parameter, e.g.
#   https://ascope.frc190code.com/?nt=wss://api.frc190code.com/api/workspaces/xrp/nt
# that points the live NT4 connection at the training server's per-student proxy instead of
# ws://<this host>:5810. Only hosts under the page's parent domain are accepted. With `nt` set, the
# patch also skips the beta welcome dialog and the beta-expired prompt (which would redirect the
# page away), since the page is then a pane inside the training IDE.
#
# A second patch (ide-layout.patch) lets the IDE set the layout: with `nt` set, Lite tells its parent
# frame it's ready, then accepts {type: 'frc190-layout', layout, liveMode} from it (only from this
# site). The IDE sends the open lesson's layout (training/templates/courses/<course>/ascope/<lesson>.json).
#
# Needs: git, node/npm, curl, ar (binutils), tar.
# Usage: platform/advantagescope-lite/build.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo_root="$(cd "$here/../.." && pwd)"
tag="$(node -p "require('$repo_root/training/toolchain.json').advantagescope.tag")"
work="$here/.src"
dist="$here/dist"
command -v ar >/dev/null || { echo "ar not found: sudo apt install binutils" >&2; exit 1; }

# 1. Official prebuilt Lite.
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/lite.ipk" \
  "https://github.com/Mechanical-Advantage/AdvantageScope/releases/download/$tag/advantagescope-lite-$tag.ipk"
(cd "$tmp" && ar x lite.ipk && mkdir data && tar -xzf data.tar.gz -C data)
rm -rf "$dist"
cp -r "$tmp/data/usr/local/bin/advantagescope-lite" "$dist"
rm -rf "$dist/__pycache__"
# docker-compose mounts dist/ read-only with a tmpfs on ascope_assets/, so that mount point has to
# exist in dist/ already (lite_server.py would create it, but can't on a read-only mount).
mkdir -p "$dist/ascope_assets"

# 2. Patched JS bundles.
if [ ! -d "$work/.git" ]; then
  git clone --depth 1 --branch "$tag" https://github.com/Mechanical-Advantage/AdvantageScope.git "$work"
else
  git -C "$work" fetch --depth 1 origin "refs/tags/$tag:refs/tags/$tag"
  git -C "$work" checkout -f "$tag"
  git -C "$work" reset -q && git -C "$work" checkout -f . && git -C "$work" clean -fdq  # drop last build's patches
fi
cd "$work"
git apply "$here/nt-url-override.patch"
git apply "$here/ide-layout.patch"
# --ignore-scripts skips postinstall downloads we already have from the prebuilt package; the
# bundler only needs the generated license list.
npm ci --ignore-scripts
node getLicenses.mjs
ASCOPE_DISTRIBUTION=LITE npm run compile
cp -r lite/static/bundles/. "$dist/static/bundles/"

echo "AdvantageScope Lite $tag (+ nt-url-override, ide-layout) -> $dist"
