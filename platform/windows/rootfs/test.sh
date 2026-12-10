#!/usr/bin/env bash
# Tests the WSL distro the Windows installer ships, on Linux. CI can't run WSL (no nested
# virtualization), so this boots the same root filesystem as a privileged container, which is what
# WSL gives it: a Linux with its own dockerd. Then it runs start.sh / stop.sh exactly as
# frc190-training.exe does, with a config folder written the way Notepad would (CRLF).
#
# Checks: dockerd starts, the stack comes up in setup mode with nothing filled in, the setup is
# saved under the config folder on C:, the server starts fully once it's set up, AdvantageScope Lite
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
  # The state folder is owned by uid 1000 inside: remove it from inside.
  docker exec "$name" rm -rf /mnt/c/ProgramData/FRC190Training/state >/dev/null 2>&1 || true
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

step "writing the optional .env like a Windows admin would (CRLF line endings)"
printf '%s\r\n' \
  "SERVER_IMAGE=$server_image" \
  "RUNNER_IMAGE=frc190-test/no-such-runner:latest" \
  "WSL_MEMORY=4GB" > "$cfg_dir/.env"

# --init: like WSL's own init, something must reap exited processes (dockerd after stop.sh).
step "booting the distro"
# /var/lib/docker gets its own volume: Docker's overlay storage can't sit on the outer container's
# overlay filesystem (CI runners refuse it). In real WSL it's on the distro's own ext4 disk.
docker run -d --name "$name" --privileged --init \
  -v "$cfg_dir:/mnt/c/ProgramData/FRC190Training" \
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
# UPDATE_CHECK_SECONDS: check for updates every 10 s instead of every 2 minutes (tested below).
docker exec -d -e UPDATE_CHECK_SECONDS=10 "$name" sh -c '/opt/frc190/platform/start.sh /mnt/c/ProgramData/FRC190Training /mnt/c/ProgramData/FRC190Training/state >/var/log/start.log 2>&1; echo $? > /var/log/start.exit'

health() {  # health <condition on the /healthz JSON j>
  for _ in $(seq 150); do
    if docker exec "$name" docker compose -f /opt/frc190/platform/docker-compose.yml exec -T server \
        node -e "fetch('http://localhost:8787/healthz').then(r=>r.json()).then(j=>process.exit($1?0:1),()=>process.exit(1))" 2>/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}
health "j.setup==='needed'" || fail "the server never came up in setup mode"
echo "server is in setup mode"
st=/mnt/c/ProgramData/FRC190Training/state
docker exec "$name" test -s "$st/setup-code" || fail "no setup code in the state folder on C:"

step "set up (what the setup page saves), then the server restarts into full mode"
key="$(node -e "const c=require('crypto');process.stdout.write(c.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs1',format:'pem'}))")"
# The state folder belongs to the server's uid (1000) now: write as root inside the distro.
KEY="$key" node -e 'process.stdout.write(JSON.stringify({github:{appId:"1",slug:"frc190-test",clientId:"Iv1.test",clientSecret:"test",webhookSecret:"test",privateKey:process.env.KEY}}))' \
  | docker exec -i "$name" sh -c "cat > $st/settings.json"
echo "eyJhIjoiYSIsInQiOiJ0IiwicyI6InMifQ==" | docker exec -i "$name" sh -c "cat > $st/tunnel/token && chown -R 1000:1000 $st"
docker exec "$name" docker compose -f /opt/frc190/platform/docker-compose.yml restart server >/dev/null
health "j.ok&&!j.setup" || fail "the server never answered /healthz after setup"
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

step "version and the update loop's token"
docker exec "$name" docker compose -f /opt/frc190/platform/docker-compose.yml exec -T server \
  node -e "fetch('http://localhost:8787/api/version').then(r=>r.json()).then(j=>process.exit(j.server.version&&j.platform.os==='linux'?0:1),()=>process.exit(1))" \
  || fail "/api/version did not answer with the server and platform versions"
docker exec "$name" test -s "$st/local-token" || fail "the server wrote no local-token for the update loop"
echo "version ok"

step "auto-update: a newer server image restarts the stack (start.sh exits 75)"
# A "newer" image under the same tag, built from the current one: what a pull of a new release does.
docker exec "$name" sh -c "printf 'FROM $server_image\\nLABEL frc190.test=newer\\n' | docker build -q -t $server_image - >/dev/null" \
  || fail "could not build a newer server image inside the distro"
for _ in $(seq 60); do
  docker exec "$name" test -s /var/log/start.exit && break
  sleep 2
done
code="$(docker exec "$name" cat /var/log/start.exit 2>/dev/null || true)"
[ "$code" = 75 ] || fail "start.sh should exit 75 for an image update (got '${code:-still running}')"
grep -q "auto-update: newer image for: server" <(docker exec "$name" cat /var/log/start.log) || fail "the update loop didn't say which image changed"
echo "start.sh stopped the stack for the update and exited 75 (the launcher/systemd starts it again)"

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

echo "PASS: WSL distro"
