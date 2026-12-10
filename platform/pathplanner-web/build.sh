#!/usr/bin/env bash
# Builds PathPlanner for the browser, at the commit pinned in training/toolchain.json, into
# platform/pathplanner-web/dist. The site serves it at /pathplanner/ and the training IDE shows it
# as a tool pane (src/components/training/ide/PathPlannerPane.tsx).
#
# PathPlanner is MIT licensed (Michael Jansen); its LICENSE ships in dist/.
#
# How: PathPlanner's GUI is Flutter and already does its file I/O through an injected
# package:file FileSystem, so web-workspace.patch (FRC 190's only change):
#   - lib/web/workspace_bridge*.dart: an in-memory FileSystem filled by the IDE (postMessage, same
#     origin only); changes under src/main/deploy are posted back once a second and the IDE saves
#     them through the workspace API (autosave + git, the same path as the editor),
#   - lib/web/platform.dart: a Platform shim (dart:io's throws in a browser),
#   - guards for desktop-only pieces: window_manager, the log file, custom field images.
# The desktop app is unchanged by the patch (every change is behind kIsWeb).
#
# Needs: git, flutter (3.41+).
# Usage: platform/pathplanner-web/build.sh            # then copy dist/ to static/pathplanner/
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo_root="$(cd "$here/../.." && pwd)"
pp_repo="$(node -p "require('$repo_root/training/toolchain.json').pathplanner.repo")"
commit="$(node -p "require('$repo_root/training/toolchain.json').pathplanner.commit")"
work="$here/.src"
dist="$here/dist"
command -v flutter >/dev/null || { echo "flutter not found" >&2; exit 1; }

if [ ! -d "$work/.git" ]; then
  git clone --quiet --filter=blob:none "https://github.com/$pp_repo.git" "$work"
fi
git -C "$work" fetch --quiet origin "$commit" 2>/dev/null || true
git -C "$work" checkout --quiet --force "$commit"
git -C "$work" clean -fdq -e build/
git -C "$work" apply "$here/web-workspace.patch"

cd "$work"
# The upstream project has no web/ folder; generate Flutter's standard one.
flutter create . --platforms web --project-name pathplanner >/dev/null
# Load fallback fonts (Roboto plus the Noto families Flutter picks per glyph) from /pathplanner/fonts/,
# which is filled below, instead of from fonts.gstatic.com, so the pane works without internet.
cat > web/flutter_bootstrap.js <<'JS'
{{flutter_js}}
{{flutter_build_config}}
_flutter.loader.load({ config: { fontFallbackBaseUrl: "/pathplanner/fonts/" } });
JS
flutter pub get >/dev/null
# --no-web-resources-cdn: CanvasKit is served with the app instead of from Google's CDN.
# --pwa-strategy=none: no service worker, so a new build is picked up on the next load.
flutter build web --release --base-href /pathplanner/ --no-web-resources-cdn --pwa-strategy=none --no-wasm-dry-run

rm -rf "$dist"
cp -r build/web "$dist"
cp LICENSE "$dist/LICENSE-PathPlanner.txt"

# Mirror every fallback font the engine can ask for (about 170 woff2 files, ~9 MB; SIL OFL).
grep -o '"[a-z0-9]*/v[0-9]*/[A-Za-z0-9_-]*\.woff2"' "$dist/main.dart.js" | tr -d '"' | sort -u > "$work/fonts.txt"
[ -s "$work/fonts.txt" ] || { echo "no fallback font list found in main.dart.js" >&2; exit 1; }
(cd "$dist" && mkdir -p fonts && cd fonts &&
  xargs -P 16 -I{} curl -sSf --retry 3 --create-dirs -o "{}" "https://fonts.gstatic.com/s/{}" < "$work/fonts.txt")
[ "$(find "$dist/fonts" -name '*.woff2' | wc -l)" -eq "$(wc -l < "$work/fonts.txt")" ] || { echo "font mirror incomplete" >&2; exit 1; }
echo "Built $dist ($(du -sh "$dist" | cut -f1)) from $pp_repo@${commit:0:12}"
