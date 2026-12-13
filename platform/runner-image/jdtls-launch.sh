#!/bin/sh
# Starts Eclipse JDT LS on stdin/stdout, the way VS Code's Java extension (redhat.java) does, using
# the copy bundled in that extension. Only the load test uses this (server/src/loadtest.ts: no
# browser there, so no VS Code window to start the extension); students get JDT LS from the
# extension itself. Same memory flags as the IDE's settings (server/src/vscode-settings.ts).
#   JDTLS_HOME  JDT LS (default: the server/ folder of the installed redhat.java extension)
#   JDTLS_DATA  per-project cache: Eclipse workspace + OSGi config (kept between sessions)
#   LSP_MEMORY  max heap, e.g. 700m
#   LOMBOK_JAR  lombok.jar to run as a Java agent (default: the newest one in the Gradle cache)
set -e
JDTLS_HOME=${JDTLS_HOME:-$(ls -d /opt/code-server/extensions/redhat.java-*/server | head -n 1)}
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

# The image's JDK, like java.jdt.ls.java.home in the IDE's settings.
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
