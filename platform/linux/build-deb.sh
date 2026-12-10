#!/usr/bin/env bash
# Builds the Linux package, platform/linux/out/frc190-training_<version>_amd64.deb:
#   /opt/frc190-training/                   the compose stack (start.sh, stop.sh, AdvantageScope Lite)
#   /opt/frc190-training/app/               the FRC 190 Training Server app (platform/desktop, Flutter)
#   /usr/lib/systemd/system/frc190-training.service
#   /usr/lib/frc190-training/frc190-training-ctl   the app's helper (start / stop / status / ...), run
#                                           through pkexec; not on PATH
#   /usr/share/polkit-1/actions/org.frc190.training.policy  lets the app run the helper as root
#   /usr/share/frc190-training/env.example  postinst copies it to /etc/frc190-training/.env (optional overrides)
#   /usr/share/icons/hicolor/*/apps/frc190-training.png, /usr/share/applications/  the logo + the app's menu entry
# With APT_PUBLIC_KEY (path to the repo's public key) or APT_SIGNING_KEY (CI's secret), the package also adds the apt repo at
# frc190code.com/apt, so `apt upgrade` updates it from then on.
# Needs: dpkg-deb, python3, node/npm (for AdvantageScope Lite if it isn't built yet), and flutter
# (with clang, cmake, ninja and libgtk-3-dev) unless APP_BUNDLE points at a `flutter build linux`
# bundle (platform/desktop/build/linux/x64/release/bundle).
#   [APP_BUNDLE=<dir>] platform/linux/build-deb.sh <version>      e.g. 1.0.412
set -euo pipefail
version="${1:?usage: build-deb.sh <version>}"
here="$(cd "$(dirname "$0")" && pwd)"
platform="$(cd "$here/.." && pwd)"
out="$here/out"
mkdir -p "$out"

[ -f "$platform/advantagescope-lite/dist/lite_server.py" ] || "$platform/advantagescope-lite/build.sh"

# The app.
if [ -z "${APP_BUNDLE:-}" ]; then
  (cd "$platform/desktop" && flutter build linux --release --build-name="$version" --dart-define=APP_VERSION="$version")
  APP_BUNDLE="$platform/desktop/build/linux/x64/release/bundle"
fi
[ -x "$APP_BUNDLE/frc190-training-app" ] || { echo "no app in $APP_BUNDLE" >&2; exit 1; }

root="$(mktemp -d)"
trap 'rm -rf "$root"' EXIT
opt="$root/opt/frc190-training"
install -d "$opt" "$root/usr/lib/systemd/system" "$root/usr/lib/frc190-training" "$root/usr/share/frc190-training" \
  "$root/usr/share/doc/frc190-training" "$root/DEBIAN"
python3 "$platform/stack/make-compose.py" "$platform/docker-compose.yml" "$opt/docker-compose.yml"
install -m 755 "$platform"/stack/*.sh "$opt/"
echo "$version" > "$opt/version"  # start.sh passes it to the server (GET /api/version)
mkdir -p "$opt/advantagescope-lite"
cp -r "$platform/advantagescope-lite/dist" "$opt/advantagescope-lite/dist"
mkdir -p "$opt/advantagescope-lite/dist/ascope_assets"  # the compose file mounts a tmpfs here
install -m 644 "$here/frc190-training.service" "$root/usr/lib/systemd/system/"
install -m 755 "$here/frc190-training-ctl" "$root/usr/lib/frc190-training/"
install -D -m 644 "$here/org.frc190.training.policy" "$root/usr/share/polkit-1/actions/org.frc190.training.policy"
cp -r "$APP_BUNDLE" "$opt/app"
chmod -R u=rwX,go=rX "$opt/app"
install -m 644 "$platform/.env.example" "$root/usr/share/frc190-training/env.example"
for d in "$platform"/branding/hicolor/*/; do
  size="$(basename "$d")"
  install -D -m 644 "$d/frc190-training.png" "$root/usr/share/icons/hicolor/$size/apps/frc190-training.png"
done
install -D -m 644 "$here/org.frc190.training.desktop" "$root/usr/share/applications/org.frc190.training.desktop"
cp "$platform/advantagescope-lite/dist/LICENSE" "$root/usr/share/doc/frc190-training/copyright.advantagescope" 2>/dev/null || true

# CI passes the signing key; the public half goes in the package.
if [ -z "${APT_PUBLIC_KEY:-}" ] && [ -n "${APT_SIGNING_KEY:-}" ]; then
  gh="$(mktemp -d)"
  GNUPGHOME="$gh" gpg --batch --quiet --import <<<"$APT_SIGNING_KEY"
  GNUPGHOME="$gh" gpg --batch --export > "$root/frc190-training.gpg.tmp"
  rm -rf "$gh"
  APT_PUBLIC_KEY="$root/frc190-training.gpg.tmp"
fi
if [ -n "${APT_PUBLIC_KEY:-}" ]; then
  install -d "$root/usr/share/keyrings" "$root/etc/apt/sources.list.d"
  install -m 644 "$APT_PUBLIC_KEY" "$root/usr/share/keyrings/frc190-training.gpg"
  echo "deb [signed-by=/usr/share/keyrings/frc190-training.gpg] https://frc190code.com/apt ./" \
    > "$root/etc/apt/sources.list.d/frc190-training.list"
  echo /etc/apt/sources.list.d/frc190-training.list > "$root/DEBIAN/conffiles"
  rm -f "$root/frc190-training.gpg.tmp"
fi

size="$(du -sk --exclude=DEBIAN "$root" | cut -f1)"
sed -e "s/@VERSION@/$version/" -e "s/@SIZE@/$size/" "$here/debian/control.in" > "$root/DEBIAN/control"
install -m 755 "$here/debian/postinst" "$here/debian/prerm" "$here/debian/postrm" "$root/DEBIAN/"
find "$root" -type d -exec chmod 755 {} +

deb="$out/frc190-training_${version}_amd64.deb"
dpkg-deb --root-owner-group -Zxz --build "$root" "$deb" >/dev/null
ls -lh "$deb"
