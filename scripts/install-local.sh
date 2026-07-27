#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PRESET="${1:-essential}"
NATIVE="${2:-}"

echo "==> Building codex-hud"
npm install
npm run build

echo "==> Registering local marketplace (codex-hub)"
if codex plugin marketplace list 2>/dev/null | rg -q 'codex-hub'; then
  echo "marketplace codex-hub already present"
else
  codex plugin marketplace add "$ROOT" --json || true
fi

echo "==> Installing plugin codex-hud@codex-hub"
codex plugin add codex-hud@codex-hub --json || codex plugin add codex-hud --marketplace codex-hub --json || {
  echo "Note: plugin add failed; you can still run the CLI directly from this repo."
}

SETUP_ARGS=(setup --preset "$PRESET")
if [[ "$NATIVE" == "--native-statusline" || "$NATIVE" == "native" ]]; then
  SETUP_ARGS+=(--native-statusline)
fi

echo "==> Running setup: ${SETUP_ARGS[*]}"
node "$ROOT/dist/src/index.js" "${SETUP_ARGS[@]}"

echo
echo "Done. Start companion HUD:"
echo "  node \"$ROOT/dist/src/index.js\" watch --cwd \"\$PWD\""
echo "or:"
echo "  \"$ROOT/scripts/tmux-hud.sh\""
