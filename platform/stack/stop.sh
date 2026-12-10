#!/bin/sh
# Stops the stack and every student sandbox. Run by frc190-training.service (ExecStop) and by
# frc190-training.exe. Stops dockerd only if start.sh started it (WSL); on Linux systemd owns it.
cd "$(dirname "$0")" || exit 1
docker compose down --timeout 40 2>/dev/null || true
docker ps -aq --filter label=frc190.runner=1 | xargs -r docker rm -f
if [ -f /run/frc190-started-dockerd ]; then
  pkill -x dockerd || true
  # Let dockerd finish writing its state before WSL shuts the distro down.
  i=0
  while pgrep -x dockerd >/dev/null && [ "$i" -lt 20 ]; do sleep 1; i=$((i + 1)); done
  rm -f /run/frc190-started-dockerd
fi
