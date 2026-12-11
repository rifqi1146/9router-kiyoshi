#!/usr/bin/env bash
# Deploy Node A in one shot: optionally sync the built CLI package into the
# live install, stop whatever owns :20128 (listener + launcher supervisor),
# then spawn exactly one server, detached, and report its version.
#
# Usage: scripts/deploy-node-a.sh [--no-sync]
#   --no-sync  restart only (skip rsync of /root/9router-kiyoshi/cli -> install)
#
# Touches only the module dir /usr/local/lib/node_modules/9router-plinian and
# the process on 0.0.0.0:20128. Never writes /root/.9router/db.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DST=/usr/local/lib/node_modules/9router-plinian
PORT=20128
LOG=/tmp/opencode/nodeA.log
NODE=/usr/local/bin/node
BIN=/usr/local/bin/9router-kiyoshi

port_pids() {
  ss -ltnp 2>/dev/null | grep ":$PORT " | grep -oP 'pid=\K[0-9]+' | sort -u | tr '\n' ' '
}
launcher_pids() {
  pgrep -f '9router-plinian/cli\.js' 2>/dev/null | tr '\n' ' '
  pgrep -f '9router-kiyoshi -p '"$PORT" 2>/dev/null | tr '\n' ' '
}

if [[ "${1:-}" != "--no-sync" ]]; then
  [[ -d "$ROOT/cli/app" ]] || { echo "missing $ROOT/cli/app: run the build first" >&2; exit 1; }
  echo "syncing $ROOT/cli -> $DST"
  rsync -a --delete "$ROOT/cli/app/" "$DST/app/" || exit 1
  rsync -a "$ROOT/cli/cli.js" "$ROOT/cli/hooks/" "$ROOT/cli/src/" \
    "$ROOT/cli/DISCLOSURE" "$ROOT/cli/LICENSE" "$ROOT/cli/README.md" \
    "$ROOT/cli/package.json" "$DST/" || exit 1
fi

echo "stopping :$PORT (listener + launcher)"
kill -15 $(port_pids) $(launcher_pids) 2>/dev/null
for _ in $(seq 1 40); do
  [[ -z "$(port_pids)" && -z "$(launcher_pids)" ]] && break
  sleep 0.5
done
kill -9 $(port_pids) $(launcher_pids) 2>/dev/null
sleep 1

echo "spawning $BIN"
mkdir -p "$(dirname "$LOG")"
cd "$DST" || exit 1
setsid nohup "$NODE" "$BIN" -p "$PORT" --host 0.0.0.0 --skip-update --no-browser \
  >> "$LOG" 2>&1 < /dev/null &
disown 2>/dev/null || true

for _ in $(seq 1 60); do
  [[ -n "$(port_pids)" ]] && break
  sleep 1
done

if [[ -z "$(port_pids)" ]]; then
  echo "server did not bind :$PORT; last log lines:" >&2
  tail -20 "$LOG" >&2
  exit 1
fi

echo -n "version: "
curl -sS --max-time 10 "http://127.0.0.1:$PORT/api/version" || echo "(version endpoint not ready)"
echo
ss -ltnp 2>/dev/null | grep ":$PORT "
echo "BUILD_ID: $(cat "$DST/app/.next-cli-build/BUILD_ID" 2>/dev/null)"
