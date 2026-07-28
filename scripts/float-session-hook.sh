#!/bin/bash
# Pair codex-hud glass float 1:1 with the Codex session that triggered this hook.
# Use #!/bin/bash (not /usr/bin/env bash): Codex hook PATH may omit /bin, which
# makes `env bash` fail with exit 127 before this script runs.
# Codex may also omit Homebrew from PATH — never rely on bare `node`.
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

resolve_node() {
  if [[ -n "${CODEX_HUD_NODE:-}" && -x "${CODEX_HUD_NODE}" ]]; then
    printf '%s\n' "${CODEX_HUD_NODE}"
    return 0
  fi
  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi

  local c
  for c in \
    /usr/local/bin/node \
    /opt/homebrew/bin/node \
    /usr/bin/node
  do
    if [[ -x "$c" ]]; then
      printf '%s\n' "$c"
      return 0
    fi
  done

  # Version managers (newest match wins via ls sort).
  local found=""
  found="$(ls -1 "${HOME}/.nvm/versions/node/"*/bin/node 2>/dev/null | sort -V | tail -1 || true)"
  if [[ -n "$found" && -x "$found" ]]; then
    printf '%s\n' "$found"
    return 0
  fi
  found="$(ls -1 "${HOME}/.volta/bin/node" 2>/dev/null | tail -1 || true)"
  if [[ -n "$found" && -x "$found" ]]; then
    printf '%s\n' "$found"
    return 0
  fi
  if [[ -x "${HOME}/.asdf/shims/node" ]]; then
    printf '%s\n' "${HOME}/.asdf/shims/node"
    return 0
  fi

  return 1
}

NODE_BIN="$(resolve_node || true)"
if [[ -z "${NODE_BIN}" ]]; then
  # Don't fail SessionStart/SessionEnd — float just won't auto-open.
  exit 0
fi

exec "$NODE_BIN" "$ENTRY" hook
