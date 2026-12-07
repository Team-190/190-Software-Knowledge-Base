#!/bin/sh
# Starts Eclipse JDT LS (the Java language server VS Code's Java extension uses) on stdin/stdout,
# for the web IDE's IntelliSense. The training server runs it inside the student's runner container
# (`docker exec -i ... sh /opt/jdtls/launch.sh`) and bridges stdio to the browser (server/src/lsp.ts).
#   JDTLS_HOME  unpacked JDT LS release (default /opt/jdtls)
#   JDTLS_DATA  per-project cache: Eclipse workspace + OSGi config (kept between sessions)
#   LSP_MEMORY  max heap, e.g. 700m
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
exec java \
  -Declipse.application=org.eclipse.jdt.ls.core.id1 \
  -Dosgi.bundles.defaultStartLevel=4 \
  -Declipse.product=org.eclipse.jdt.ls.core.product \
  -Dosgi.checkConfiguration=true \
  -Dlog.level=WARNING \
  -Xms64m -Xmx"${LSP_MEMORY:-700m}" -XX:+UseSerialGC \
  --add-modules=ALL-SYSTEM \
  --add-opens java.base/java.util=ALL-UNNAMED \
  --add-opens java.base/java.lang=ALL-UNNAMED \
  -jar "$LAUNCHER" \
  -configuration "$CONFIG" \
  -data "$JDTLS_DATA/workspace"
