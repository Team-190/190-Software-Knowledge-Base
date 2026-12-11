#!/bin/sh
# Starts Eclipse JDT LS (the Java language server VS Code's Java extension uses) on stdin/stdout,
# for the web IDE's IntelliSense. The training server runs it inside the student's runner container
# (`docker exec -i ... sh /opt/jdtls/launch.sh`) and bridges stdio to the browser (server/src/lsp.ts).
#   JDTLS_HOME  unpacked JDT LS release (default /opt/jdtls)
#   JDTLS_DATA  per-project cache: Eclipse workspace + OSGi config (kept between sessions)
#   LSP_MEMORY  max heap, e.g. 700m
#   LOMBOK_JAR  lombok.jar to run as a Java agent (default: the newest one in the Gradle cache)
set -e
JDTLS_HOME=${JDTLS_HOME:-/opt/jdtls}
: "${JDTLS_DATA:?JDTLS_DATA must be set}"
LAUNCHER=$(ls "$JDTLS_HOME"/plugins/org.eclipse.equinox.launcher_*.jar | head -n 1)
# JDT LS writes into its -configuration directory, and the release's copy is read-only in the
# image: use a private copy, keyed by the launcher's version so an upgrade starts clean.
CONFIG="$JDTLS_DATA/config-$(basename "$LAUNCHER" .jar)"
if [ ! -f "$CONFIG/config.ini" ]; then
  mkdir -p "$CONFIG"
  cp -R "$JDTLS_HOME/config_linux/." "$CONFIG/"
fi
# The image's JAVA_TOOL_OPTIONS (MaxRAMPercentage) is for Gradle; the server gets an explicit heap.
unset JAVA_TOOL_OPTIONS

# Lombok: Eclipse's compiler only runs it as a Java agent (VS Code's Java extension adds the same
# flag). Without it every @Getter/@Builder/@RequiredArgsConstructor use is a red squiggle. The
# robot builds already put Lombok in the Gradle cache; use the newest one there, since an older
# agent may not understand a newer project's code.
if [ -z "$LOMBOK_JAR" ]; then
  LOMBOK_DIR="${GRADLE_USER_HOME:-$HOME/.gradle}/caches/modules-2/files-2.1/org.projectlombok/lombok"
  LOMBOK_VERSION=$(ls "$LOMBOK_DIR" 2>/dev/null | sort -V | tail -n 1)
  if [ -n "$LOMBOK_VERSION" ]; then
    LOMBOK_JAR=$(ls "$LOMBOK_DIR/$LOMBOK_VERSION"/*/"lombok-$LOMBOK_VERSION.jar" 2>/dev/null | head -n 1)
  fi
fi
set --
if [ -n "$LOMBOK_JAR" ] && [ -f "$LOMBOK_JAR" ]; then set -- "-javaagent:$LOMBOK_JAR"; fi

# -XX:TieredStopAtLevel=1 (C1 JIT only): each page load starts a fresh server, and under the
# sandbox's CPU limit the full JIT took ~16 edits to bring error checking down to its ~0.6 s floor
# (2+ s before that); C1 gets there in ~5, with the same steady-state speed.
exec java "$@" \
  -Declipse.application=org.eclipse.jdt.ls.core.id1 \
  -Dosgi.bundles.defaultStartLevel=4 \
  -Declipse.product=org.eclipse.jdt.ls.core.product \
  -Dosgi.checkConfiguration=true \
  -Dlog.level=WARNING \
  -Xms64m -Xmx"${LSP_MEMORY:-700m}" -XX:+UseSerialGC -XX:TieredStopAtLevel=1 \
  --add-modules=ALL-SYSTEM \
  --add-opens java.base/java.util=ALL-UNNAMED \
  --add-opens java.base/java.lang=ALL-UNNAMED \
  -jar "$LAUNCHER" \
  -configuration "$CONFIG" \
  -data "$JDTLS_DATA/workspace"
