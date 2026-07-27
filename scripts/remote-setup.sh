#!/usr/bin/env bash
set -euo pipefail

PRESET="${1:-full}"
NATIVE="${2:-}"
CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"
CACHE_ROOT="$CODEX_HOME/plugins/cache/codex-hud/codex-hud"

if [[ ! -d "$CACHE_ROOT" ]]; then
  echo "Plugin cache not found at $CACHE_ROOT" >&2
  echo "Install first:" >&2
  echo "  codex plugin marketplace add ddsyw/codex-hud" >&2
  echo "  codex plugin add codex-hud@codex-hud" >&2
  exit 1
fi

PLUGIN_ROOT="$(ls -1d "$CACHE_ROOT"/* 2>/dev/null | sort -V | tail -1)"
ENTRY="$PLUGIN_ROOT/dist/src/index.js"
if [[ ! -f "$ENTRY" ]]; then
  echo "Missing $ENTRY" >&2
  exit 1
fi

ARGS=(setup --preset "$PRESET")
if [[ "$NATIVE" == "--native-statusline" || "$NATIVE" == "native" ]]; then
  ARGS+=(--native-statusline)
fi

echo "Using plugin root: $PLUGIN_ROOT"
node "$ENTRY" "${ARGS[@]}"
echo
echo "Glass float auto-follows each Codex session after reopen."
echo "  Manual: node \"$ENTRY\" float --cwd \"\$PWD\""
echo "  Stop:   node \"$ENTRY\" float --stop"
echo "Optional terminal companion:"
echo "  node \"$ENTRY\" watch --cwd \"\$PWD\""
