#!/usr/bin/env bash
# Pair codex-hud glass float 1:1 with the Codex session that triggered this hook.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -n "${PLUGIN_ROOT:-}" && -f "${PLUGIN_ROOT}/dist/src/index.js" ]]; then
  ROOT="$PLUGIN_ROOT"
elif [[ -n "${CLAUDE_PLUGIN_ROOT:-}" && -f "${CLAUDE_PLUGIN_ROOT}/dist/src/index.js" ]]; then
  ROOT="$CLAUDE_PLUGIN_ROOT"
fi

ENTRY="$ROOT/dist/src/index.js"
if [[ ! -f "$ENTRY" ]]; then
  # Dev checkout without build — ignore quietly so session start never fails.
  exit 0
fi

exec node "$ENTRY" hook
