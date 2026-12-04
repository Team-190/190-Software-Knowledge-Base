#!/bin/sh
# Brings up the training server stack and stays in the foreground while it runs. Shared by:
#   - the Linux package: frc190-training.service runs `start.sh /etc/frc190-training`
#   - the Windows installer: frc190-training.exe runs it in the FRC190Training WSL distro with
#     `start.sh /mnt/c/ProgramData/FRC190Training`
# Runs as root from the folder it's installed in (next to docker-compose.yml).
#   start.sh <config folder holding .env and github-app.pem>
set -eu
cfg="$1"
cd "$(dirname "$0")"

if [ ! -f "$cfg/.env" ] || [ ! -f "$cfg/github-app.pem" ]; then
  echo "Put .env and github-app.pem in the config folder first (see the README)." >&2
  exit 2
fi
# Notepad saves CRLF line endings; compose wants LF.
tr -d '\r' < "$cfg/.env" > .env
cp "$cfg/github-app.pem" github-app.pem
chmod 600 .env
# The server container runs as uid 1000 and mounts the key read-only; only it may read it.
chown 1000:1000 github-app.pem
chmod 400 github-app.pem

# Student workspaces live on the distro's own disk (fast), owned by the runner image's user.
mkdir -p /srv/frc190/workspaces
chown 1000:1000 /srv/frc190/workspaces

# On Linux, systemd runs dockerd. In WSL nothing does, so start it (and note that we did, so
# stop.sh stops it again).
if ! pgrep -x dockerd >/dev/null; then
  # Its own session (setsid -f): when the stack crashes and is restarted, dockerd must not go down
  # with the WSL session that started it.
  setsid -f dockerd >/var/log/dockerd.log 2>&1
  touch /run/frc190-started-dockerd
fi
i=0
until docker info >/dev/null 2>&1; do
  i=$((i + 1))
  [ "$i" -gt 60 ] && { echo "dockerd did not start; see /var/log/dockerd.log" >&2; exit 1; }
  sleep 1
done

# Values the compose file needs that are fixed inside this distro (they override .env).
DOCKER_GID="$(getent group docker | cut -d: -f3)"
export DOCKER_GID
export WORKSPACES_DIR=/srv/frc190/workspaces

runner_image="$(sed -n 's/^RUNNER_IMAGE=//p' .env | tail -n 1)"
runner_image="${runner_image:-ghcr.io/team-190/frc190-training-runner:latest}"
# Pull updates; keep going with what's already here if there's no internet.
docker pull "$runner_image" || echo "warning: could not pull $runner_image" >&2
docker compose pull --ignore-pull-failures || true

exec docker compose up --no-build --remove-orphans
