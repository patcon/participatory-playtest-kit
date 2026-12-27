#!/usr/bin/env bash
# Launches, checks, drives and stops one verification instance of apps/kitchen-sink-demo.
# Run with no arguments for usage. See ../SKILL.md.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../.." && pwd)
APP=$ROOT/apps/kitchen-sink-demo
AUDIT=$ROOT/.audit/verify-kitchen-sink
# What this checkout's running instance is; removed by `down`.
STATE=$AUDIT/current
FEATURES="counter arrivals seat-map matchmaking valence valence-statements valence-canvas image-canvas"
NO_PHONE="[I can't use a phone right now]"

die() { echo "control: $*" >&2; exit 1; }

find_agent_browser() {
  if [ -n "${AGENT_BROWSER:-}" ]; then echo "$AGENT_BROWSER"; return; fi
  # The mise shim is on PATH but fails without a default version, so try it before trusting it.
  if agent-browser --version >/dev/null 2>&1; then echo agent-browser; return; fi
  local found
  found=$(ls -t "$HOME"/.local/share/mise/installs/node/*/bin/agent-browser 2>/dev/null | head -1)
  [ -n "$found" ] || die "agent-browser not found; set AGENT_BROWSER to its path"
  echo "$found"
}

load() {
  [ -f "$STATE" ] || die "no instance; run 'up' first"
  # shellcheck disable=SC1090
  . "$STATE"
}

started() { ps -o lstart= -p "$1" 2>/dev/null | xargs; }
# The recorded process, not another that was since given its pid.
ours_alive() { [ -n "$(started "$PID")" ] && [ "$(started "$PID")" = "$STARTED" ]; }

# Pids of live `vp dev` servers of the app folders given, from Vite's own lock files.
live_dev() {
  local lock pid
  for lock in "$@"; do
    [ -f "$lock" ] || continue
    pid=$(sed -n 's/.*"pid": *\([0-9]*\).*/\1/p' "$lock" | head -1)
    if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then echo "$pid ${lock#"$ROOT"/}"; fi
  done
}

page_ok() { curl -skf --max-time 5 "$1/" 2>/dev/null | grep -q '<title>Demos</title>'; }
# /agents/* goes to the Worker, which answers its own plain 404 for a room it doesn't have.
worker_ok() { [ "$(curl -sk --max-time 5 "$1/agents/none/none" 2>/dev/null)" = "Not Found" ]; }

build_packages() {
  (cd "$ROOT" && command vp run --filter 'kitchen-sink-demo^...' build) >"$1" 2>&1 ||
    { tail -30 "$1" >&2; die "package build failed: $1"; }
}

cmd_up() {
  if [ -f "$STATE" ]; then
    load
    if ours_alive; then die "already up at $URL (run $RUN); use it, or 'down' first"; fi
    rm "$STATE"
  fi
  [ -d "$APP/node_modules" ] || die "not installed; run 'vp install' in $ROOT"
  local busy
  busy=$(live_dev "$APP"/node_modules/.vite/lock/*.json)
  [ -z "$busy" ] || die "someone else's dev server runs in this checkout (pid $busy). Don't drive or stop it: use a git worktree"

  RUN=$(date +%Y%m%d-%H%M%S)
  EVIDENCE=$AUDIT/$RUN
  mkdir -p "$EVIDENCE"
  busy=$(live_dev "$ROOT"/apps/*/node_modules/.vite/lock/*.json)
  if [ -n "$busy" ]; then
    echo "note: not building packages, as another app's dev server watches them ($busy)"
  else
    build_packages "$EVIDENCE/build.log"
  fi

  PORT=${PORT:-5391}
  while lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; do PORT=$((PORT + 1)); done
  URL=https://127.0.0.1:$PORT
  # Job control gives the server its own process group, so `down` can stop vp, node and workerd together.
  set -m
  (cd "$APP" && exec vp dev --port "$PORT" --strictPort --host 127.0.0.1) \
    >"$EVIDENCE/server.log" 2>&1 </dev/null &
  PID=$!
  set +m
  sleep 0.2
  STARTED=$(started "$PID")
  local rev
  rev=$(git -C "$ROOT" rev-parse --short HEAD)
  printf '%s=%q\n' RUN "$RUN" PID "$PID" STARTED "$STARTED" PORT "$PORT" URL "$URL" \
    EVIDENCE "$EVIDENCE" REV "$rev" >"$STATE"

  local i
  for i in $(seq 1 120); do
    if ! ours_alive; then
      tail -30 "$EVIDENCE/server.log" >&2
      rm -f "$STATE"
      die "the server exited"
    fi
    if page_ok "$URL" && worker_ok "$URL"; then
      echo "ready: $URL"
      echo "evidence: $EVIDENCE"
      return
    fi
    sleep 0.5
  done
  tail -30 "$EVIDENCE/server.log" >&2
  die "not ready after 60 s; run 'down'"
}

cmd_doctor() {
  load
  local failed=0 group
  check() { if eval "$2"; then echo "ok    $1"; else echo "FAIL  $1"; failed=1; fi; }
  # Read by the check below, through eval.
  # shellcheck disable=SC2034
  group=$(ps -o pgid= -p "$(lsof -nP -tiTCP:"$PORT" -sTCP:LISTEN 2>/dev/null | head -1)" 2>/dev/null | xargs || true)
  check "our server is running (pid $PID)" ours_alive
  check "port $PORT is ours" '[ "$group" = "$PID" ]'
  check "$URL serves this app" 'page_ok "$URL"'
  check "the Worker answers" 'worker_ok "$URL"'
  # The app reads these packages' packed dist, so an edit to them shows only after a build.
  check "packed packages are newer than their source (else 'rebuild')" \
    '[ -z "$(for p in "$ROOT"/packages/{room,demo-shell,simulator}; do find "$p/src" -type f -newer "$p/dist/index.mjs"; done | head -1)" ]'
  check "agent-browser runs" '"$(find_agent_browser)" --version >/dev/null 2>&1'
  echo "info  run $RUN, launched at $REV, checkout now $(git -C "$ROOT" rev-parse --short HEAD) with $(git -C "$ROOT" status --porcelain | wc -l | xargs) uncommitted"
  echo "info  evidence $EVIDENCE"
  return $failed
}

cmd_rebuild() { load; build_packages "$EVIDENCE/rebuild.log"; echo "rebuilt; reload the pages"; }

cmd_ab() {
  load
  local device=${1:?device}; shift
  [ $# -gt 0 ] || die "usage: ab <device> <agent-browser command...>"
  "$(find_agent_browser)" --session "vks-$RUN-$device" --ignore-https-errors "$@"
}

cmd_demo() {
  load
  local feature=${1:?feature} device=${2:-desktop} i path
  case " $FEATURES " in *" $feature "*) ;; *) die "no feature '$feature'; one of: $FEATURES" ;; esac
  # Tall enough for the whole phone frame: a click on what's outside the viewport is refused.
  cmd_ab "$device" set viewport 1440 1000 >/dev/null
  cmd_ab "$device" open "$URL/$feature" >/dev/null
  cmd_ab "$device" wait --text "$NO_PHONE" >/dev/null
  cmd_ab "$device" find role button click --name "$NO_PHONE" >/dev/null
  # Both screens' sockets, as a swap or tap made before they open can be lost.
  for i in front phone-frame; do
    cmd_ab "$device" wait "[data-testid=$i] [aria-label^=Connected]" >/dev/null
  done
  path=$(cmd_ab "$device" get url)
  echo "$path"
}

cmd_proof() {
  load
  local device=${1:?device} name=${2:?name}
  mkdir -p "$(dirname "$EVIDENCE/$name")"
  { cmd_ab "$device" get url; cmd_ab "$device" snapshot; } >"$EVIDENCE/$name.aria.txt"
  cmd_ab "$device" screenshot "$EVIDENCE/$name.png" >/dev/null
  cmd_ab "$device" errors >"$EVIDENCE/$name.errors.txt"
  [ -s "$EVIDENCE/$name.png" ] || die "no screenshot at $EVIDENCE/$name.png"
  echo "$EVIDENCE/$name.{aria.txt,png,errors.txt}"
}

# Flip reads the way up from beta, invert and spin from beta and gamma; see features/valence.md for poses.
cmd_tilt() {
  load
  local device=${1:?device} beta=${2:?beta} gamma=${3:?gamma} dir old new browser page i
  dir=$EVIDENCE/.tilt
  mkdir -p "$dir"
  old=$(cat "$dir/$device.pid" 2>/dev/null || true)
  browser=$(cmd_ab "$device" get cdp-url)
  page=$(cmd_ab "$device" get url)
  # The browser takes one override at a time, so the last pose is let go first. Its pid is checked, as it may since be another process.
  if [ -n "$old" ] && ps -o command= -p "$old" 2>/dev/null | grep -q 'tilt\.mjs'; then
    kill "$old"
    while kill -0 "$old" 2>/dev/null; do sleep 0.05; done
  fi
  # Emptied first, so a "held" in it is this tilt's.
  : >"$dir/$device.log"
  node "$(dirname "${BASH_SOURCE[0]}")/tilt.mjs" "$browser" "$page" "$beta" "$gamma" \
    >>"$dir/$device.log" 2>&1 </dev/null &
  new=$!
  for i in $(seq 1 60); do
    if grep -q '^held' "$dir/$device.log"; then
      echo "$new" >"$dir/$device.pid"
      echo "holding $device at beta $beta, gamma $gamma (simulated)"
      return
    fi
    kill -0 "$new" 2>/dev/null || break
    sleep 0.2
  done
  kill "$new" 2>/dev/null || true
  cat "$dir/$device.log" >&2
  die "couldn't tilt $device"
}

cmd_download() {
  load
  local device=${1:?device} button=${2:?button name} file=${3:?file name} ref
  # agent-browser downloads by ref or CSS only, so the name is looked up in a snapshot.
  ref=$(cmd_ab "$device" snapshot -i | grep -F "button \"$button\"" | grep -o 'ref=e[0-9]*' | head -1 | cut -d= -f2)
  [ -n "$ref" ] || die "no button '$button' on $device's page"
  cmd_ab "$device" download "@$ref" "$EVIDENCE/$file" >/dev/null
  [ -s "$EVIDENCE/$file" ] || die "nothing downloaded"
  echo "$EVIDENCE/$file"
}

cmd_down() {
  load
  local ab session i
  ab=$(find_agent_browser)
  for session in $("$ab" session list 2>/dev/null | grep -o "vks-$RUN-[A-Za-z0-9_-]*" || true); do
    "$ab" --session "$session" close >/dev/null || echo "warning: couldn't close $session" >&2
  done
  if ours_alive; then
    kill -TERM -- "-$PID"
    for i in $(seq 1 40); do
      kill -0 -- "-$PID" 2>/dev/null || break
      sleep 0.25
    done
    if kill -0 -- "-$PID" 2>/dev/null; then die "process group $PID is still running"; fi
  fi
  rm "$STATE"
  echo "stopped; evidence kept in $EVIDENCE:"
  ls "$EVIDENCE"
}

usage() {
  cat <<USAGE
usage: control.sh <command>
  up                          build the packed packages, start the app, wait until it's usable
  doctor                      read-only: is this instance worth driving?
  rebuild                     repack packages/{room,demo-shell,simulator} after editing them
  demo <feature> [device]     open a fresh session of a feature's demo, both screens connected; prints its URL
  ab <device> <args...>       agent-browser in that device's own browser (any name, such as desktop or ann)
  proof <device> <name>       save the page's aria snapshot, screenshot and page errors as evidence
  tilt <device> <beta> <gamma>  hold that device at an angle, as a simulated motion sensor, until the next tilt
  download <device> <button> <file>  press a button that downloads, and save the file as evidence
  down                        close our browsers, stop our server, keep the evidence
features: $FEATURES
USAGE
}

case "${1:-}" in
  up | doctor | rebuild | demo | ab | proof | tilt | download | down) cmd=$1; shift; "cmd_$cmd" "$@" ;;
  *) usage; exit 2 ;;
esac
