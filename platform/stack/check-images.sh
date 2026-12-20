#!/bin/sh
# One update check of the server stack's images, run every couple of minutes by start.sh (which
# is the one process that runs the server: the auto-update loop lives there, nothing else runs).
# Pulls the newest images and exits:
#   0   nothing running needs replacing (or there's no internet: keep what's here)
#   10  a running service (server, ascope, cloudflared) has a newer image: restart to use it
# The student sandbox image is pulled too, but needs no restart here: the server moves sandboxes
# to it (Runner.maintain() in server/src/runner.ts).
# Runs as root from the folder with docker-compose.yml, with start.sh's environment.
cd "$(dirname "$0")" || exit 0

runner_image="$(sed -n 's/^RUNNER_IMAGE=//p' .env 2>/dev/null | tail -n 1)"
runner_image="${runner_image:-ghcr.io/team-190/frc190-training-runner:latest}"
docker pull -q "$runner_image" >/dev/null 2>&1 || true
docker compose pull -q --ignore-pull-failures >/dev/null 2>&1 || true

changed=""
for service in $(docker compose config --services 2>/dev/null); do
  cid="$(docker compose ps -q "$service" 2>/dev/null | head -n 1)"
  [ -n "$cid" ] || continue
  running="$(docker inspect --format '{{.Image}}' "$cid" 2>/dev/null)" || continue
  ref="$(docker inspect --format '{{.Config.Image}}' "$cid" 2>/dev/null)" || continue
  pulled="$(docker image inspect --format '{{.Id}}' "$ref" 2>/dev/null)" || continue
  if [ -n "$pulled" ] && [ "$running" != "$pulled" ]; then changed="$changed $service"; fi
done
if [ -n "$changed" ]; then
  echo "auto-update: newer image for:$changed"
  exit 10
fi
exit 0
