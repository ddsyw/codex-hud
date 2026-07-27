#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PRESET="${1:-full}"
NATIVE="${2:-}"

echo "==> Building codex-hud"
npm install
npm run build

echo "==> Registering local marketplace (codex-hud)"
if codex plugin marketplace list 2>/dev/null | rg -q 'codex-hud'; then
  echo "marketplace codex-hud already present"
else
  codex plugin marketplace add "$ROOT" --json || true
fi

echo "==> Installing plugin codex-hud@codex-hud (skills + hooks)"
codex plugin add codex-hud@codex-hud --json || codex plugin add codex-hud --marketplace codex-hud --json || {
  echo "Note: plugin add failed; you can still run the CLI directly from this repo."
}

# Keep plugin cache skills/hooks in sync with this checkout (dev installs).
CACHE_ROOT="${CODEX_HOME:-$HOME/.codex}/plugins/cache/codex-hud/codex-hud"
if [[ -d "$CACHE_ROOT" ]]; then
  PLUGIN_CACHE="$(ls -1d "$CACHE_ROOT"/* 2>/dev/null | sort -V | tail -1 || true)"
  if [[ -n "${PLUGIN_CACHE:-}" && -d "$PLUGIN_CACHE" ]]; then
    echo "==> Syncing checkout → $PLUGIN_CACHE"
    rsync -a --delete \
      --exclude node_modules \
      --exclude .git \
      "$ROOT/" "$PLUGIN_CACHE/"
  fi
fi

SETUP_ARGS=(setup --preset "$PRESET")
if [[ "$NATIVE" == "--native-statusline" || "$NATIVE" == "native" ]]; then
  SETUP_ARGS+=(--native-statusline)
fi

echo "==> Running setup: ${SETUP_ARGS[*]}"
node "$ROOT/dist/src/index.js" "${SETUP_ARGS[@]}"

# Ensure float auto-follow is on for local installs
node -e "
const fs=require('fs'); const path=require('path'); const os=require('os');
const home=process.env.CODEX_HOME||path.join(os.homedir(),'.codex');
const p=path.join(home,'plugins','codex-hud','config.json');
let cfg={};
try{cfg=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}
cfg.float={...(cfg.float||{}), autoFollow:true};
fs.mkdirSync(path.dirname(p),{recursive:true});
fs.writeFileSync(p, JSON.stringify(cfg,null,2)+'\n');
console.log('float.autoFollow=true →', p);
" || true

echo
echo "Done. Skills available in-plugin: codex-hud-setup / codex-hud-configure"
echo "Glass float auto-follows each Codex session (SessionStart/SessionEnd)."
echo "  Close with × / Esc / ⌘W"
echo "  Manual: node \"$ROOT/dist/src/index.js\" float --cwd \"\$PWD\""
echo "  Stop:   node \"$ROOT/dist/src/index.js\" float --stop"
echo "Optional terminal companion:"
echo "  node \"$ROOT/dist/src/index.js\" watch --cwd \"\$PWD\""
