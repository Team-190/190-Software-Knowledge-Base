#!/bin/sh
# Brings up the training server stack and stays in the foreground while it runs. Shared by:
#   - the Linux package: frc190-training.service runs
#     `start.sh /etc/frc190-training /var/lib/frc190-training /var/log/frc190-training/server.log`
#   - the Windows installer: frc190-training.exe runs it in the FRC190Training WSL distro with
#     `start.sh /mnt/c/ProgramData/FRC190Training /mnt/c/ProgramData/FRC190Training/state`
#     (and writes its output to logs\server.log itself)
# Runs as root from the folder it's installed in (next to docker-compose.yml).
#   start.sh <config folder> <state folder> [log file]
# The config folder may hold a .env with overrides (none are needed). The state folder is where the
# setup page saves the GitHub App and tunnel token; until it has them, the server serves only the
# setup page (`frc190-training setup` prints its link).
set -eu
cfg="$1"
state="$2"
log="${3:-}"
cd "$(dirname "$0")"

# With a log file: everything below (image pulls, every container's output, the server's
# sign-ins and sign-outs) goes to it as well as to stdout (the journal). One file, like Windows'
# logs\server.log, started over past 10 MB with the previous one kept as server.log.old.
if [ -n "$log" ]; then
  mkdir -p "$(dirname "$log")"
  if [ "$(stat -c %s "$log" 2>/dev/null || echo 0)" -gt 10485760 ]; then mv -f "$log" "$log.old"; fi
  touch "$log"
  # Readable by admins (group adm, as for the journal) without a password; nobody else.
  chgrp adm "$(dirname "$log")" "$log" 2>/dev/null || true
  chmod 750 "$(dirname "$log")"
  chmod 640 "$log"
  rc="$(mktemp)"
  { c=0; "$0" "$cfg" "$state" || c=$?; echo "$c" > "$rc"; } 2>&1 | tee -a "$log"
  code="$(cat "$rc")"
  rm -f "$rc"
  exit "${code:-1}"
fi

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
