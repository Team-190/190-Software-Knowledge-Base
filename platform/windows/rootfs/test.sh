#!/usr/bin/env bash
# Tests the WSL distro the Windows installer ships, on Linux. CI can't run WSL (no nested
# virtualization), so this boots the same root filesystem as a privileged container, which is what
# WSL gives it: a Linux with its own dockerd. Then it runs start.sh / stop.sh exactly as
# frc190-training.exe does, with a config folder written the way Notepad would (CRLF).
#
# Checks: dockerd starts, the stack comes up, the server answers /healthz, AdvantageScope Lite
# serves its page, and stop.sh takes everything (student sandboxes included) down.
#
#   platform/windows/rootfs/test.sh [server image]
# The server image (default: built from this repo) is loaded into the distro's dockerd, so the test
# doesn't depend on what's published on ghcr.io.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
server_image="${1:-frc190-training-server:test}"
name=frc190-wsl-test
cfg_dir="$(mktemp -d)"
cleanup() {
  docker rm -f -v "$name" >/dev/null 2>&1 || true
  rm -rf "$cfg_dir"
}
trap cleanup EXIT

fail() { echo "FAIL: $*" >&2; docker exec "$name" sh -c 'tail -n 40 /var/log/start.log; grep -i "level=error" /var/log/dockerd.log | tail -n 5' >&2 || true; exit 1; }
step() { echo "--- $*"; }

docker image inspect frc190-wsl-rootfs >/dev/null 2>&1 || fail "build the distro first (platform/windows/build.sh)"
if [ "$server_image" = "frc190-training-server:test" ]; then
  step "building the server image"
  docker build -q -t "$server_image" -f "$repo/platform/server/Dockerfile" "$repo" >/dev/null
fi

step "writing a config folder like a Windows admin would (CRLF line endings)"
node -e "const c=require('crypto');process.stdout.write(c.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs1',format:'pem'}))" > "$cfg_dir/github-app.pem"
printf '%s\r\n' \
  "SITE_ORIGIN=https://frc190code.com" \
  "API_ORIGIN=https://api.frc190code.com" \
  "SESSION_SECRET=$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")" \
  "GITHUB_OAUTH_CLIENT_ID=test" "GITHUB_OAUTH_CLIENT_SECRET=test" \
  "GITHUB_APP_ID=1" "GITHUB_APP_INSTALLATION_ID=1" "GITHUB_WEBHOOK_SECRET=test" \
  "GITHUB_APP_PRIVATE_KEY=/run/secrets/github-app.pem" \
  "SERVER_IMAGE=$server_image" \
  "RUNNER_IMAGE=frc190-test/no-such-runner:latest" \
  "CLOUDFLARE_TUNNEL_TOKEN=not-a-real-token" \
  "WSL_MEMORY=4GB" > "$cfg_dir/.env"

# --init: like WSL's own init, something must reap exited processes (dockerd after stop.sh).
step "booting the distro"
# /var/lib/docker gets its own volume: Docker's overlay storage can't sit on the outer container's
# overlay filesystem (CI runners refuse it). In real WSL it's on the distro's own ext4 disk.
docker run -d --name "$name" --privileged --init \
  -v "$cfg_dir:/mnt/c/ProgramData/FRC190Training:ro" \
  --mount type=volume,dst=/var/lib/docker \
  frc190-wsl-rootfs sleep infinity >/dev/null

step "loading the server image into the distro's own dockerd"
# STORAGE_DRIVER=vfs for hosts that can't nest overlayfs (e.g. rootless Docker). CI and WSL use overlay2.
docker exec -e SD="${STORAGE_DRIVER:-overlay2}" "$name" sh -c 'dockerd --storage-driver="$SD" >/var/log/dockerd.log 2>&1 & for i in $(seq 60); do docker info >/dev/null 2>&1 && exit 0; sleep 1; done; exit 1' \
  || fail "dockerd did not start inside the distro"
# The stack's other images too, pulled outside, so the test doesn't hinge on the distro's network.
for img in python:3.12-slim cloudflare/cloudflared:latest; do
  docker image inspect "$img" >/dev/null 2>&1 || docker pull -q "$img" >/dev/null
done
# This test started dockerd itself, in place of start.sh: mark it so stop.sh stops it, as in WSL.
docker exec "$name" touch /run/frc190-started-dockerd
docker save "$server_image" python:3.12-slim cloudflare/cloudflared:latest | docker exec -i "$name" docker load -q >/dev/null

step "start.sh (as frc190-training.exe runs it)"
docker exec -d "$name" sh -c '/opt/frc190/platform/start.sh /mnt/c/ProgramData/FRC190Training >/var/log/start.log 2>&1'

healthy=""
for _ in $(seq 150); do
  if docker exec "$name" docker compose -f /opt/frc190/platform/docker-compose.yml exec -T server \
      node -e "fetch('http://localhost:8787/healthz').then(r=>r.json()).then(j=>process.exit(j.ok?0:1),()=>process.exit(1))" 2>/dev/null; then
    healthy=yes
    break
  fi
  sleep 2
done
[ -n "$healthy" ] || fail "the server never answered /healthz"
echo "server /healthz ok"

docker exec "$name" sh -c 'tr -d "\r" < /mnt/c/ProgramData/FRC190Training/.env | cmp -s - /opt/frc190/platform/.env' \
  || fail ".env was not copied with CRLF stripped"
grep -q "warning: could not pull frc190-test/no-such-runner" <(docker exec "$name" cat /var/log/start.log) \
  || fail "a missing runner image should only warn"

step "AdvantageScope Lite"
docker exec "$name" docker compose -f /opt/frc190/platform/docker-compose.yml exec -T ascope \
  python -c "import urllib.request,sys; sys.exit(0 if b'<html' in urllib.request.urlopen('http://localhost:5808/').read().lower() else 1)" \
  || fail "AdvantageScope Lite did not serve its page"
echo "ascope ok"

step "the student-sandbox network has no way out"
internal="$(docker exec "$name" docker network inspect frc190-runner -f '{{.Internal}}')"
[ "$internal" = "true" ] || fail "frc190-runner network should be internal (got $internal)"
echo "frc190-runner is internal"

step "stop.sh"
# A leftover student sandbox must be removed too.
docker exec "$name" docker run -d --label frc190.runner=1 --network frc190-runner "$server_image" sleep 600 >/dev/null
docker exec "$name" /opt/frc190/platform/stop.sh
sleep 2
if docker exec "$name" pgrep -x dockerd >/dev/null; then fail "dockerd still running after stop.sh"; fi
docker exec -e SD="${STORAGE_DRIVER:-overlay2}" "$name" sh -c 'dockerd --storage-driver="$SD" >/var/log/dockerd2.log 2>&1 & for i in $(seq 30); do docker info >/dev/null 2>&1 && break; sleep 1; done'
left="$(docker exec "$name" docker ps -aq --filter label=frc190.runner=1 | wc -l)"
running="$(docker exec "$name" docker ps -q | wc -l)"
[ "$left" -eq 0 ] || fail "$left student sandbox(es) left behind"
[ "$running" -eq 0 ] || fail "$running container(s) still running after stop.sh"
echo "everything stopped"

step "start.sh refuses to run without a config"
docker exec "$name" sh -c 'mkdir -p /tmp/empty; /opt/frc190/platform/start.sh /tmp/empty' >/dev/null 2>&1 && fail "start.sh ran without .env"
echo "missing config is refused"

echo "PASS: WSL distro"
