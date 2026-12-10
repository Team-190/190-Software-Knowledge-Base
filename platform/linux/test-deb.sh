#!/usr/bin/env bash
# End-to-end test of the Linux package on a machine with systemd and Docker (CI: ubuntu-latest).
# Installs the older .deb, checks the install, brings the stack up through systemd with a throwaway
# setup, exercises the off switch and crash restart, upgrades to the .deb under test, then removes
# and purges. Leaves the machine as it found it.
#   sudo platform/linux/test-deb.sh <older .deb> <.deb under test> [server image]
# The server image (default: built from this repo) keeps the test off ghcr.io.
set -euo pipefail
old_deb="$(realpath "${1:?usage: test-deb.sh <old.deb> <new.deb> [server image]}")"
new_deb="$(realpath "${2:?usage: test-deb.sh <old.deb> <new.deb> [server image]}")"
server_image="${3:-frc190-training-server:test}"
repo="$(cd "$(dirname "$0")/../.." && pwd)"
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
cfg=/etc/frc190-training
state=/var/lib/frc190-training
unit=frc190-training.service
ctl=/usr/lib/frc190-training/frc190-training-ctl  # the app's helper (not on PATH)
compose=(docker compose -f /opt/frc190-training/docker-compose.yml --project-directory /opt/frc190-training)
failures=0

check() {  # check <description> <command...>
  local what="$1"; shift
  if "$@" >/dev/null 2>&1; then echo "  ok   $what"; else echo "  FAIL $what"; failures=$((failures + 1)); fi
}
section() { echo; echo "== $*"; }
wait_for() {  # wait_for <seconds> <command...>
  local secs="$1"; shift
  for _ in $(seq "$secs"); do "$@" >/dev/null 2>&1 && return 0; sleep 1; done
  return 1
}
healthy() {
  "${compose[@]}" exec -T server node -e \
    "fetch('http://localhost:8787/healthz').then(r=>r.json()).then(j=>process.exit(j.ok&&!j.setup?0:1),()=>process.exit(1))"
}
setup_mode() {
  "${compose[@]}" exec -T server node -e \
    "fetch('http://localhost:8787/healthz').then(r=>r.json()).then(j=>process.exit(j.setup==='needed'?0:1),()=>process.exit(1))"
}
ascope_ok() {
  "${compose[@]}" exec -T ascope python -c \
    "import urllib.request,sys; sys.exit(0 if b'<html' in urllib.request.urlopen('http://localhost:5808/').read().lower() else 1)"
}
stack_down() { [ -z "$(docker ps -q --filter label=com.docker.compose.project=frc190-training)" ]; }
mode_of() { stat -c %a "$1"; }
dump() {
  echo "--- systemctl status"; systemctl status "$unit" --no-pager -n 0 || true
  echo "--- journal"; journalctl -u "$unit" --no-pager -n 80 || true
}
trap 'if [ "$failures" -gt 0 ]; then dump; fi' EXIT

if [ "$server_image" = "frc190-training-server:test" ]; then
  echo "building the server image"
  docker build -q -t "$server_image" -f "$repo/platform/server/Dockerfile" "$repo" >/dev/null
fi

section "install the older version"
apt-get install -y -q "$old_deb" >/dev/null
check "package installed" dpkg -s frc190-training
for f in /opt/frc190-training/docker-compose.yml /opt/frc190-training/start.sh \
         /opt/frc190-training/advantagescope-lite/dist/lite_server.py "$ctl" \
         /opt/frc190-training/app/frc190-training-app /opt/frc190-training/app/lib/libapp.so \
         /usr/share/polkit-1/actions/org.frc190.training.policy \
         /usr/lib/systemd/system/frc190-training.service /usr/share/applications/org.frc190.training.desktop \
         /usr/share/icons/hicolor/256x256/apps/frc190-training.png; do
  check "installed $f" test -e "$f"
done
check "nothing added to PATH" bash -c '! dpkg -L frc190-training | grep -qE "^/usr/(local/)?s?bin/"'
check "the app's libraries resolve" bash -c '! ldd /opt/frc190-training/app/frc190-training-app | grep -q "not found"'
check "one menu entry, the app" bash -c 'grep -q "^Exec=/opt/frc190-training/app/frc190-training-app$" /usr/share/applications/org.frc190.training.desktop && grep -q "^Terminal=false" /usr/share/applications/org.frc190.training.desktop'
check "helper's JSON status" bash -c "\"$ctl\" status --json | python3 -c 'import json,sys; json.load(sys.stdin)'"
check "compose file has no build section (pulls images)" bash -c '! grep -q "build:" /opt/frc190-training/docker-compose.yml'
check "compose file is valid" bash -c "touch /opt/frc190-training/.env && ${compose[*]} config -q; rm -f /opt/frc190-training/.env"

section "config"
check "$cfg is only readable by root" test "$(mode_of $cfg)" = 700
check ".env created, mode 600" test "$(mode_of $cfg/.env)" = 600
check "state folder owned by the server's user, mode 700" test "$(stat -c '%u %a' $state)" = "1000 700"
check "workspaces folder owned by uid 1000" test "$(stat -c %u /srv/frc190/workspaces)" = 1000

section "starts in setup mode, with nothing filled in"
check "enabled at boot" systemctl is-enabled --quiet "$unit"
# Point it at the image under test (the install already started it with the published one).
"$ctl" stop >/dev/null
sed -i 's#^\#\?RUNNER_IMAGE=.*#RUNNER_IMAGE=frc190-test/no-such-runner:latest#' "$cfg/.env"
echo "SERVER_IMAGE=$server_image" >> "$cfg/.env"
"$ctl" start >/dev/null
check "service active" systemctl is-active --quiet "$unit"
check "server answers /healthz in setup mode (up to 5 min)" wait_for 300 setup_mode
check "setup prints the link" bash -c "\"$ctl\" setup | grep -q 'http://localhost:8787/setup?code='"
check "setup-code prints the code the app uses" test "$("$ctl" setup-code)" = "$(tr -d '\n' < $state/setup-code)"
code="$(tr -d '\n' < $state/setup-code)"
check "setup code readable only by the server's user" test "$(stat -c '%u %a' $state/setup-code)" = "1000 600"
check "setup page opens with the code" test "$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:8787/setup?code=$code")" = 302
check "setup page refuses without it" test "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8787/setup)" = 403
check "setup page refuses through the tunnel" test "$(curl -s -o /dev/null -w '%{http_code}' -H 'cf-ray: 1' "http://localhost:8787/setup?code=$code")" = 404
check "status says GitHub isn't connected" bash -c "\"$ctl\" status | grep -q 'GitHub not connected'"
check "JSON status says GitHub isn't connected" bash -c "\"$ctl\" status --json | grep -q '\"setup\":\"github\"'"

section "settings (what the app's Settings page does)"
env_before="$("$ctl" env-get)"
check "env-get prints .env" test -n "$env_before"
printf '%s\nMAX_CONCURRENT_BUILDS=3\n' "$env_before" | "$ctl" env-set
check "env-set saves it" grep -q '^MAX_CONCURRENT_BUILDS=3$' "$cfg/.env"
check "env-set keeps .env mode 600" test "$(mode_of $cfg/.env)" = 600
printf '%s\n' "$env_before" | "$ctl" env-set

section "set up (what the setup page saves)"
key="$(node -e "const c=require('crypto');process.stdout.write(c.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs1',format:'pem'}))")"
KEY="$key" node -e 'const fs=require("fs");const s=JSON.parse(fs.readFileSync(process.argv[1]));s.github={appId:"1",slug:"frc190-test",clientId:"Iv1.test",clientSecret:"test",webhookSecret:"test",privateKey:process.env.KEY};fs.writeFileSync(process.argv[1],JSON.stringify(s))' "$state/settings.json"
echo "eyJhIjoiYSIsInQiOiJ0IiwicyI6InMifQ==" > "$state/tunnel/token"
chown -R 1000:1000 "$state"
settings_sum="$(sha256sum "$state/settings.json")"
"$ctl" stop >/dev/null
"$ctl" start >/dev/null
check "service active" systemctl is-active --quiet "$unit"
check "server answers /healthz, set up (up to 5 min)" wait_for 300 healthy
check "AdvantageScope Lite serves its page" wait_for 60 ascope_ok
check "student-sandbox network is internal" test "$(docker network inspect frc190-runner -f '{{.Internal}}')" = true
check "the tunnel reads the saved token" bash -c "docker inspect \$(${compose[*]} ps -aq tunnel) -f '{{.Config.Cmd}}' | grep -q token-file"
check "status says set up" bash -c "\"$ctl\" status | grep -q 'Setup: *done'"
check "status says running" bash -c "\"$ctl\" status --json | grep -q '\"active\":\"active\"'"
check "restart" "$ctl" restart
check "running again after restart" wait_for 300 healthy

section "off switch: stop"
docker run -d --label frc190.runner=1 --network frc190-runner "$server_image" sleep 600 >/dev/null
"$ctl" stop >/dev/null
check "service inactive" bash -c "! systemctl is-active --quiet $unit"
check "stack containers gone" stack_down
check "student sandboxes gone" test -z "$(docker ps -aq --filter label=frc190.runner=1)"
check "Docker itself still running (systemd owns it on Linux)" systemctl is-active --quiet docker

section "off switch: don't start at boot"
"$ctl" disable >/dev/null
check "disabled" bash -c "! systemctl is-enabled --quiet $unit"
"$ctl" enable >/dev/null
check "enabled again" systemctl is-enabled --quiet "$unit"

section "restarts after a crash"
"$ctl" start >/dev/null
wait_for 300 healthy || true
pid="$(systemctl show -p MainPID --value "$unit")"
kill -9 "$pid"
check "systemd restarted it" wait_for 60 bash -c "systemctl is-active --quiet $unit && [ \"\$(systemctl show -p MainPID --value $unit)\" != $pid ]"
check "server healthy again" wait_for 300 healthy

section "upgrade to the version under test (while running)"
apt-get install -y -q "$new_deb" >/dev/null
check "new version installed" test "$(dpkg-query -W -f '${Version}' frc190-training)" = "$(dpkg-deb -f "$new_deb" Version)"
check "setup kept" test "$(sha256sum "$state/settings.json")" = "$settings_sum"
check "running again after the upgrade" wait_for 300 healthy
check "the server's output is in its log file too" bash -c "grep -q 'incoming request\|Server listening' /var/log/frc190-training/server.log"
check "the log file is readable by root and group adm only" test "$(stat -c '%G %a' /var/log/frc190-training/server.log)" = "adm 640"

section "upgrade keeps 'disable'"
"$ctl" disable >/dev/null
apt-get install -y -q --reinstall "$new_deb" >/dev/null
check "still disabled" bash -c "! systemctl is-enabled --quiet $unit"
check "and not running" bash -c "! systemctl is-active --quiet $unit"

section "remove"
apt-get remove -y -q frc190-training >/dev/null
check "unit gone" bash -c "! systemctl cat $unit"
check "program files gone" test ! -e /opt/frc190-training/docker-compose.yml
check "setup kept for a reinstall" test -f "$state/settings.json"
check "nothing running" stack_down

section "purge"
apt-get purge -y -q frc190-training >/dev/null
check "config removed" test ! -e "$cfg"
check "setup removed" test ! -e "$state"
check "log removed" test ! -e /var/log/frc190-training
check "workspaces removed" test ! -e /srv/frc190/workspaces
docker network rm frc190-runner frc190-training_edge >/dev/null 2>&1 || true

echo
if [ "$failures" -gt 0 ]; then echo "$failures check(s) failed"; exit 1; fi
echo "PASS: Linux package"
