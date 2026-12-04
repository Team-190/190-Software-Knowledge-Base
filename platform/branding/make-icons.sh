#!/usr/bin/env bash
# Regenerates the icons from serverlogo.png (run after changing the logo; the results are committed
# so builds don't need ImageMagick):
#   icon.ico            Windows: frc190-training.exe, the .msi, its shortcuts (16-256 px)
#   hicolor/<n>x<n>/    Linux: /usr/share/icons/hicolor/<n>x<n>/apps/frc190-training.png
# Needs ImageMagick 7 (magick).
set -euo pipefail
cd "$(dirname "$0")"
magick serverlogo.png -define icon:auto-resize=256,128,64,48,32,24,16 icon.ico
for n in 16 24 32 48 64 128 256 512; do
  mkdir -p "hicolor/${n}x${n}"
  magick serverlogo.png -resize "${n}x${n}" -strip "hicolor/${n}x${n}/frc190-training.png"
done
ls -l icon.ico hicolor/*/*
