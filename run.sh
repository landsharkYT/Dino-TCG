#!/usr/bin/env bash
# run.sh — start the DinoTCG site locally with Ctrl+C teardown and stale-process cleanup.
#
#   ./run.sh          start in dev mode (hot reload)
#   ./run.sh prod     build, then serve the production bundle
#   ./run.sh stop     stop whatever this script previously started (even after a hard kill)
#
# Process bookkeeping: every child runs in its own process group (setsid) and is
# registered in .run/ so a fresh run always kills leftovers from a previous run,
# and Ctrl+C (or any exit) tears down every group it owns. No orphans, no port fights.
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"
RUN_DIR="${RUN_DIR:-"$ROOT/.run"}"
mkdir -p "$RUN_DIR"
PORT="${PORT:-3000}"

FRONTEND_NAME="frontend"
BACKEND_NAME="backend"

# Future backend — set its launch command here, e.g.:
#   BACKEND_CMD=(python3 backend/server.py)
BACKEND_CMD=()

declare -A TOKENS=([frontend]="pnpm" [backend]="${BACKEND_CMD[0]:-none}")

group_alive() { # $1 pgid
  ps -o pgid= -g "$1" 2>/dev/null | grep -q .
}

stop_one() { # $1 name
  local name="$1"
  local pgidfile="$RUN_DIR/$name.pgid" tokenfile="$RUN_DIR/$name.token"
  rm -f "$RUN_DIR/$name.pid"
  [[ -f "$pgidfile" ]] || return 0
  local pgid; pgid="$(cat "$pgidfile")"
  local token="${TOKENS[$name]:-}"

  if group_alive "$pgid"; then
    # Sanity: the group leader must still look like our command (guards against pid reuse).
    if [[ -n "$token" && -r "/proc/$pgid/cmdline" ]] && grep -q "$token" "/proc/$pgid/cmdline"; then
      echo "→ stopping $name (group $pgid)"
    else
      echo "→ skipping stale $name: group $pgid no longer matches “$token”"
      rm -f "$pgidfile" "$tokenfile"
      return 0
    fi
    kill -TERM -- "-$pgid" 2>/dev/null || true
    for _ in $(seq 1 25); do
      group_alive "$pgid" || break
      sleep 0.2
    done
    if group_alive "$pgid"; then
      echo "→ $name not exiting, sending SIGKILL"
      kill -KILL -- "-$pgid" 2>/dev/null || true
      sleep 0.3
    fi
  else
    echo "→ $name already stopped"
  fi
  rm -f "$pgidfile" "$tokenfile"
}

start_one() { # $1 name, rest = command
  local name="$1"; shift
  stop_one "$name"
  echo "→ starting $name: $*"
  setsid "$@" >>"$RUN_DIR/$name.log" 2>&1 &
  local pid=$!
  echo "$pid" >"$RUN_DIR/$name.pgid"
  echo "$pid" >"$RUN_DIR/$name.pid"
}

cleanup() {
  local rc=$?
  trap - INT TERM HUP EXIT
  echo
  stop_one "$FRONTEND_NAME"
  if [[ ${#BACKEND_CMD[@]} -gt 0 ]]; then stop_one "$BACKEND_NAME"; fi
  exit "$rc"
}
trap cleanup INT TERM HUP EXIT

if [[ "${1:-}" == "stop" ]]; then
  stop_one "$FRONTEND_NAME"
  if [[ ${#BACKEND_CMD[@]} -gt 0 ]]; then stop_one "$BACKEND_NAME"; fi
  echo "→ done"
  exit 0
fi

sync_schema() {
  echo "→ synchronizing database schema…"
  pnpm db:push
}

case "${1:-}" in
  prod)
    sync_schema
    echo "→ building production bundle…"
    pnpm run build
    FRONTEND_CMD=(pnpm run start -p "$PORT")
    ;;
  "" | dev)
    sync_schema
    FRONTEND_CMD=(pnpm run dev -p "$PORT")
    ;;
  *)
    echo "usage: $0 [dev|prod|stop]" >&2
    exit 2
    ;;
esac

start_one "$FRONTEND_NAME" "${FRONTEND_CMD[@]}"
if [[ ${#BACKEND_CMD[@]} -gt 0 ]]; then start_one "$BACKEND_NAME" "${BACKEND_CMD[@]}"; fi

echo "→ site up at http://localhost:$PORT (logs in $RUN_DIR/)"
echo "→ press Ctrl+C to stop everything"

while :; do
  if ! kill -0 -- "$(cat "$RUN_DIR/$FRONTEND_NAME.pid")" 2>/dev/null; then
    echo "→ frontend exited; tearing down…"
    exit 1
  fi
  if [[ ${#BACKEND_CMD[@]} -gt 0 ]] && ! kill -0 -- "$(cat "$RUN_DIR/$BACKEND_NAME.pid")" 2>/dev/null; then
    echo "→ backend exited; tearing down…"
    exit 1
  fi
  sleep 1
done
