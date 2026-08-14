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
# Unregistered processes still holding the port are adopted and stopped too.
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

# port_owner_pgid $1 token — echo the pgid of a live process group that both
# listens on $PORT and contains a process whose cmdline matches the token.
# This is how an unregistered stray (e.g. started outside run.sh) gets adopted.
port_owner_pgid() {
  local token="$1" pid pgid
  command -v ss >/dev/null 2>&1 || return 1
  pid="$(ss -ltnp 2>/dev/null | grep ":$PORT" | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)"
  [[ -n "$pid" ]] || return 1
  pgid="$(ps -o pgid= -p "$pid" | tr -d ' ')"
  [[ -n "$pgid" ]] || return 1
  ps -o cmd= -g "$pgid" | grep -q -- "$token" || return 1
  echo "$pgid"
}

stop_one() { # $1 name
  local name="$1"
  local pgidfile="$RUN_DIR/$name.pgid" tokenfile="$RUN_DIR/$name.token"
  local token="${TOKENS[$name]:-}"
  rm -f "$RUN_DIR/$name.pid"
  local pgid=""
  local adopted=""
  [[ -f "$pgidfile" ]] && pgid="$(cat "$pgidfile")"

  if ! group_alive "$pgid"; then
    # No live registered group: adopt one that still owns the port.
    if [[ -n "$token" ]]; then
      local stray
      if stray="$(port_owner_pgid "$token")"; then
        pgid="$stray"
        adopted=1
        echo "→ adopting unregistered $name on port $PORT (group $pgid)"
      fi
    fi
  fi

  if ! group_alive "$pgid"; then
    [[ -f "$pgidfile" ]] && echo "→ $name already stopped"
    rm -f "$pgidfile" "$tokenfile"
    return 0
  fi

  # An adopted group already proved it matches the token (via port_owner_pgid).
  # Registered groups: the leader must still look like our command (guards against pid reuse).
  if [[ -z "$adopted" && -n "$token" && -r "/proc/$pgid/cmdline" ]] && grep -q "$token" "/proc/$pgid/cmdline"; then
    echo "→ stopping $name (group $pgid)"
  elif [[ -z "$adopted" ]]; then
    echo "→ skipping stale $name: group $pgid no longer matches “$token”"
    rm -f "$pgidfile" "$tokenfile"
    return 0
  else
    echo "→ stopping $name (group $pgid)"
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

case "${1:-}" in
  prod)
    echo "→ building production bundle…"
    pnpm run build
    FRONTEND_CMD=(pnpm run start -p "$PORT")
    ;;
  "" | dev)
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