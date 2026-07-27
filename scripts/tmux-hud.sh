#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENTRY="$ROOT/dist/src/index.js"
CWD="${1:-$PWD}"

if [[ ! -f "$ENTRY" ]]; then
  echo "Missing $ENTRY — run: cd \"$ROOT\" && npm run build" >&2
  exit 1
fi

if ! command -v tmux >/dev/null 2>&1; then
  echo "tmux not found. Run manually:" >&2
  echo "  node \"$ENTRY\" watch --cwd \"$CWD\"" >&2
  exit 1
fi

if [[ -z "${TMUX:-}" ]]; then
  SESSION="codex-hud-$$"
  tmux new-session -d -s "$SESSION" -c "$CWD"
  tmux split-window -v -t "$SESSION" -c "$CWD" "node \"$ENTRY\" watch --cwd '$CWD'"
  tmux select-pane -t "$SESSION":0.0
  tmux attach -t "$SESSION"
else
  tmux split-window -v -c "$CWD" "node \"$ENTRY\" watch --cwd '$CWD'"
fi
