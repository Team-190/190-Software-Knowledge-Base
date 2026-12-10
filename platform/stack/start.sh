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

# What's installed, for the server's GET /api/version (the IDE's status bar). On Windows the
# launcher passes both in; the Linux package has its version next to this script.
export FRC190_PLATFORM="${FRC190_PLATFORM:-linux}"
if [ -z "${FRC190_PLATFORM_VERSION:-}" ] && [ -f ./version ]; then FRC190_PLATFORM_VERSION="$(cat ./version)"; fi
export FRC190_PLATFORM_VERSION="${FRC190_PLATFORM_VERSION:-}"

# The stack runs in the background while this script, the one process that runs the server, checks
# for updates every couple of minutes (no separate updater). An update warns everyone in the IDE,
# waits 15 s, then stops the stack and exits 75: systemd (Restart=on-failure) and the Windows
# launcher start this script again, which comes up on the new images.
docker compose up --no-build --remove-orphans &
up=$!
trap 'kill -TERM "$up" 2>/dev/null; wait "$up" 2>/dev/null; exit 143' TERM INT

# Linux package from frc190code.com/apt (the app, these scripts, the service): if a newer one is
# there, install it. Not as part of this service: its postinst restarts the service, which would kill
# apt halfway, so systemd-run runs it on its own.
apt_list=/etc/apt/sources.list.d/frc190-training.list
tried_package=""
package_update() {
  [ "$FRC190_PLATFORM" = linux ] && [ -f "$apt_list" ] && command -v systemd-run >/dev/null || return 0
  apt-get update -qq -o Dir::Etc::sourcelist="$apt_list" -o Dir::Etc::sourceparts=- -o APT::Get::List-Cleanup=0 >/dev/null 2>&1 || return 0
  installed="$(dpkg-query -W -f '${Version}' frc190-training 2>/dev/null)" || return 0
  candidate="$(apt-cache policy frc190-training 2>/dev/null | sed -n 's/^ *Candidate: //p')"
  [ -n "$candidate" ] && [ "$candidate" != "(none)" ] && [ "$candidate" != "$installed" ] || return 0
  dpkg --compare-versions "$candidate" gt "$installed" || return 0
  # Once per version: if the install fails, don't warn everyone again every two minutes.
  [ "$candidate" != "$tried_package" ] || return 0
  tried_package="$candidate"
  ./restart-notice.sh "$state" "an update to $candidate"
  echo "auto-update: installing frc190-training $candidate (was $installed)"
  systemd-run --unit="frc190-training-upgrade-$(date +%s)" --collect \
    env DEBIAN_FRONTEND=noninteractive apt-get install -y -q --only-upgrade \
    -o Dpkg::Options::=--force-confold frc190-training >/dev/null 2>&1 || true
}

every="${UPDATE_CHECK_SECONDS:-120}"
waited=0
while kill -0 "$up" 2>/dev/null; do
  sleep 5
  waited=$((waited + 5))
  [ "$waited" -ge "$every" ] || continue
  waited=0
  rc=0
  ./check-images.sh || rc=$?
  if [ "$rc" -eq 10 ]; then
    ./restart-notice.sh "$state" "a server update"
    echo "auto-update: restarting on the new images"
    docker compose stop --timeout 40 >/dev/null 2>&1 || true
    kill -TERM "$up" 2>/dev/null || true
    wait "$up" 2>/dev/null || true
    exit 75
  fi
  package_update
done
code=0
wait "$up" || code=$?
exit "$code"
