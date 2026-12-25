#!/usr/bin/env bash
# Everything journey.test.ts needs, in platform/e2e/.cache: the pinned VS Code (code-server) with the
# extensions the runner image has, the lesson snapshots, and the site built against the test's server.
# Run it again after changing the site, the VS Code extension or the training-templates submodule;
# `setup.sh site` (or editor, lessons) redoes only that part.
set -euo pipefail
cd "$(dirname "$0")"
root="$(cd ../.. && pwd)"
cache="$PWD/.cache"
pin() { node -p "require('$root/training/toolchain.json').vscode.$1"; }

fetch() {  # <file name> <sha256> <url>: downloads once, and always checks the hash
  local f="$cache/downloads/$1"
  mkdir -p "$cache/downloads"
  if ! echo "$2  $f" | sha256sum -c --status 2>/dev/null; then
    curl -fsSL --retry 3 -o "$f" "$3"
    echo "$2  $f" | sha256sum -c -
  fi
}

editor() {
  local cs java debug v
  cs="$(pin codeServer.version)"; java="$(pin java.version)"; debug="$(pin javaDebug.version)"
  fetch "code-server-$cs.tgz" "$(pin codeServer.sha256)" "https://github.com/coder/code-server/releases/download/v$cs/code-server-$cs-linux-amd64.tar.gz"
  fetch "java-$java.vsix" "$(pin java.sha256)" "https://open-vsx.org/api/redhat/java/linux-x64/$java/file/redhat.java-$java@linux-x64.vsix"
  fetch "java-debug-$debug.vsix" "$(pin javaDebug.sha256)" "https://open-vsx.org/api/vscjava/vscode-java-debug/$debug/file/vscjava.vscode-java-debug-$debug.vsix"
  (cd "$root/platform/vscode-extension" && npm ci --no-audit --no-fund && npm run package)
  rm -rf "$cache/code-server" "$cache/extensions"
  mkdir -p "$cache/code-server" "$cache/extensions"
  tar xzf "$cache/downloads/code-server-$cs.tgz" --no-same-owner --strip-components=1 -C "$cache/code-server"
  for v in "$cache/downloads/java-$java.vsix" "$cache/downloads/java-debug-$debug.vsix" "$root/platform/vscode-extension/frc190-training.vsix"; do
    "$cache/code-server/bin/code-server" --extensions-dir "$cache/extensions" --user-data-dir "$cache/install-data" --install-extension "$v"
  done
  rm -rf "$cache/install-data"
}

lessons() {
  cd "$root"
  [ -d training/templates/.generated/maven ] || npm run training -- gompeilib
  npm run training -- build
  warm
}

# The server always runs Gradle with --offline (students' sandboxes have no internet), so everything a
# project needs has to be in the Gradle cache first, as in the runner image (platform/runner-image/Dockerfile).
warm() {
  local shared="$root/training/templates/shared/gradle" image="$root/platform/runner-image/gradle" sim
  export FRC190_LOCAL_MAVEN="$root/training/templates/.generated/maven"
  rm -rf "$cache/warm"
  cp -r training/templates/.generated/horse/final "$cache/warm"
  cd "$cache/warm"
  chmod +x gradlew
  gradle() { ./gradlew --console=plain -I "$shared/local-maven.init.gradle" -I "$image/platform-sim.init.gradle" "$@"; }
  gradle -I "$image/download-sources.init.gradle" compileJava frc190DownloadSources spotlessApply
  gradle test -Plesson=01-robot-mode
  # The simulator's own libraries download just before it starts; once it has, it can stop.
  FRC190_PLATFORM_SIM=1 setsid ./gradlew --no-daemon --console=plain -I "$shared/local-maven.init.gradle" -I "$image/platform-sim.init.gradle" run > "$cache/logs/setup-sim.log" 2>&1 &
  sim=$!
  for _ in $(seq 180); do
    if grep -q '^> Task :run$' "$cache/logs/setup-sim.log" || ! kill -0 "$sim" 2>/dev/null; then break; fi
    sleep 1
  done
  sleep 5
  kill -- "-$sim" 2>/dev/null || true
  wait "$sim" || true
  grep -q '^> Task :run$' "$cache/logs/setup-sim.log" || { tail -30 "$cache/logs/setup-sim.log"; return 1; }
  cd "$root"
  rm -rf "$cache/warm"
}

site() {
  cd "$root"
  TRAINING_API_URL=http://localhost:18787 npx docusaurus build --out-dir "$cache/site"
}

# The three don't depend on each other: run them together, each with its own log.
mkdir -p "$cache/logs"
parts=("$@"); [ $# -gt 0 ] || parts=(editor lessons site)
declare -A pids
for part in "${parts[@]}"; do
  case "$part" in editor|lessons|site) ;; *) echo "no such part: $part"; exit 2 ;; esac
  (set -e; "$part") > "$cache/logs/setup-$part.log" 2>&1 &
  pids[$part]=$!
done
failed=0
for part in "${parts[@]}"; do
  if wait "${pids[$part]}"; then echo "$part: done"; else failed=1; echo "$part: FAILED"; tail -40 "$cache/logs/setup-$part.log"; fi
done
exit "$failed"
