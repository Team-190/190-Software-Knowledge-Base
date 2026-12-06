#!/usr/bin/env bash
# Builds what the Windows installer bundles, into platform/windows/out/:
#   frc190-training.exe  the launcher (Go, cross-compiled; a GUI-subsystem exe, so the app can run it without a console window)
#   frc190-wsl.tar       the WSL2 distro (Ubuntu + Docker + the compose stack), from rootfs/Dockerfile
#   env.example          the config template (platform/.env.example)
# The MSI itself is built on Windows by CI (installer/Package.wxs, WiX v5).
# Needs: docker, go, x86_64-w64-mingw32-windres (Ubuntu: binutils-mingw-w64-x86-64), node/npm (for
# AdvantageScope Lite if it isn't built yet).
# Usage: [VERSION=1.0.123] platform/windows/build.sh    (VERSION goes in the exe's Properties)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
platform="$(cd "$here/.." && pwd)"
out="$here/out"
rm -rf "$out" && mkdir -p "$out"

# AdvantageScope Lite (the distro serves it).
[ -f "$platform/advantagescope-lite/dist/lite_server.py" ] || "$platform/advantagescope-lite/build.sh"

# The distro, built from its own small context.
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
python3 "$platform/stack/make-compose.py" "$platform/docker-compose.yml" "$stage/docker-compose.yml"
cp "$platform/stack/start.sh" "$platform/stack/stop.sh" "$stage/"
cp -r "$platform/advantagescope-lite/dist" "$stage/ascope-dist"
mkdir -p "$stage/ascope-dist/ascope_assets"  # the compose file mounts a tmpfs here
docker build --pull -t frc190-wsl-rootfs -f "$here/rootfs/Dockerfile" "$stage"
cid="$(docker create frc190-wsl-rootfs)"
docker export "$cid" -o "$out/frc190-wsl.tar"
docker rm "$cid" >/dev/null

# The launcher, with the server logo as its icon (platform/branding/icon.ico) and its version.
version="${VERSION:-0.0.0}"
rc="$stage/resources.rc"
sed -e "s#@ICON@#$platform/branding/icon.ico#" -e "s/@VERSION@/$version/" \
    -e "s/@VERSION_COMMAS@/$(echo "$version" | tr . ,),0/" "$here/launcher/resources.rc.in" > "$rc"
# The .rc needs no C preprocessor (no #include, no macros); this stand-in just drops // comments,
# so no MinGW compiler is needed.
# shellcheck disable=SC2016  # the $ belong to the generated script
printf '#!/bin/sh\nfor a; do f="$a"; done; sed "/^[[:space:]]*\\/\\//d" "$f"\n' > "$stage/rcpp"
chmod +x "$stage/rcpp"
x86_64-w64-mingw32-windres --preprocessor="$stage/rcpp" -O coff -i "$rc" -o "$here/launcher/rsrc_windows_amd64.syso"
(cd "$here/launcher" && GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -H windowsgui -X main.version=$version" -o "$out/frc190-training.exe" .)

cp "$platform/.env.example" "$out/env.example"
ls -lh "$out"
