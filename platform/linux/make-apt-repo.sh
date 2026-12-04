#!/usr/bin/env bash
# Makes a signed flat apt repo from .deb files, for frc190code.com/apt:
#   deb [signed-by=/usr/share/keyrings/frc190-training.gpg] https://frc190code.com/apt ./
# The signing key (ASCII-armored private key) comes from $APT_SIGNING_KEY; the public key is
# written next to the repo as frc190-training.gpg (and .asc).
# Needs: apt-ftparchive (package apt-utils), gpg.
#   platform/linux/make-apt-repo.sh <out dir> <deb>...
set -euo pipefail
out="${1:?usage: make-apt-repo.sh <out dir> <deb>...}"; shift
: "${APT_SIGNING_KEY:?set APT_SIGNING_KEY to the armored private key}"
mkdir -p "$out"
cp "$@" "$out/"
export GNUPGHOME; GNUPGHOME="$(mktemp -d)"
trap 'rm -rf "$GNUPGHOME"' EXIT
gpg --batch --quiet --import <<<"$APT_SIGNING_KEY"
fpr="$(gpg --batch --with-colons --list-secret-keys | awk -F: '/^fpr/ {print $10; exit}')"
gpg --batch --yes --export "$fpr" > "$out/frc190-training.gpg"
gpg --batch --yes --armor --export "$fpr" > "$out/frc190-training.asc"
cd "$out"
apt-ftparchive packages . > Packages
gzip -9kf Packages
apt-ftparchive -o APT::FTPArchive::Release::Origin="FRC 190" \
  -o APT::FTPArchive::Release::Label="FRC 190 training" \
  -o APT::FTPArchive::Release::Suite=stable release . > Release
gpg --batch --yes --local-user "$fpr" --clearsign -o InRelease Release
gpg --batch --yes --local-user "$fpr" -abs -o Release.gpg Release
ls -lh
