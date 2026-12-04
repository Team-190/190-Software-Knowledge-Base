#!/bin/sh
# Brings up the training server stack and stays in the foreground while it runs. Shared by:
#   - the Linux package: frc190-training.service runs `start.sh /etc/frc190-training`
#   - the Windows installer: frc190-training.exe runs it in the FRC190Training WSL distro with
#     `start.sh /mnt/c/ProgramData/FRC190Training`
# Runs as root from the folder it's installed in (next to docker-compose.yml).
#   start.sh <config folder> <state folder>
# The config folder may hold a .env with overrides (none are needed). The state folder is where the
# setup page saves the GitHub App and tunnel token; until it has them, the server serves only the
# setup page (`frc190-training setup` prints its link).
set -eu
cfg="$1"
state="$2"
cd "$(dirname "$0")"

# Notepad saves CRLF line endings; compose wants LF.
if [ -f "$cfg/.env" ]; then tr -d '\r' < "$cfg/.env" > .env; else : > .env; fi
chmod 600 .env

# The server and cloudflared both run as uid 1000. On Windows the state folder is on C: (drvfs),
# where chown/chmod do nothing and the folder's Windows permissions apply instead.
mkdir -p "$state/tunnel"
chown 1000:1000 "$state" "$state/tunnel" 2>/dev/null || true
chmod 700 "$state" "$state/tunnel" 2>/dev/null || true
export FRC190_STATE_DIR="$state"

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
