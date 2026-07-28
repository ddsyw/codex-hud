#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PRESET="${1:-full}"
NATIVE="${2:-}"
CODEX_HOME="${CODEX_HOME:-$HOME/.codex}"

echo "==> Building codex-hud"
npm install
npm run build

echo "==> Ensuring LOCAL marketplace (avoids git rematerialize → repeated Review hooks)"
# Replace any previous codex-hud marketplace entry with this checkout.
if codex plugin marketplace remove codex-hud --json >/dev/null 2>&1; then
  echo "removed previous marketplace entry: codex-hud"
fi
codex plugin marketplace add "$ROOT" --json || {
  echo "Warning: marketplace add failed; continuing with direct plugin cache sync." >&2
}

echo "==> Installing plugin codex-hud@codex-hud (skills + hooks)"
codex plugin add codex-hud@codex-hud --json || codex plugin add codex-hud --marketplace codex-hud --json || {
  echo "Note: plugin add failed; you can still run the CLI directly from this repo."
}

# Keep plugin cache runtime files in sync with this checkout (dev installs).
# Sync only relevant paths — avoid full-tree --delete churn.
CACHE_ROOT="$CODEX_HOME/plugins/cache/codex-hud/codex-hud"
if [[ -d "$CACHE_ROOT" ]]; then
  PLUGIN_CACHE="$(ls -1d "$CACHE_ROOT"/* 2>/dev/null | sort -V | tail -1 || true)"
  if [[ -n "${PLUGIN_CACHE:-}" && -d "$PLUGIN_CACHE" ]]; then
    echo "==> Syncing checkout → $PLUGIN_CACHE"
    for rel in dist scripts hooks skills .codex-plugin .agents .claude-plugin package.json README.md LICENSE; do
      if [[ -e "$ROOT/$rel" ]]; then
        rsync -a "$ROOT/$rel" "$PLUGIN_CACHE/"
      fi
    done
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

# If Codex already wrote trusted_hash rows, keep enabled=true (helps some builds).
python3 - <<'PY' || true
from pathlib import Path
import os, re
cfg_path = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex")) / "config.toml"
if not cfg_path.exists():
    raise SystemExit(0)
text = cfg_path.read_text()
keys = [
    'codex-hud@codex-hud:hooks/hooks.json:session_start:0:0',
    'codex-hud@codex-hud:hooks/hooks.json:session_end:0:0',
]
out = text
changed = False
for key in keys:
    header = f'[hooks.state."{key}"]'
    if header not in out:
        continue
    start = out.index(header)
    m = re.search(r"\n\[", out[start + 1 :])
    end = start + 1 + m.start() if m else len(out)
    section = out[start:end]
    if re.search(r"(?m)^enabled\s*=", section):
        continue
    if "trusted_hash" in section:
        section2 = re.sub(
            r'(trusted_hash\s*=\s*"[^"]*")',
            r"\1\nenabled = true",
            section,
            count=1,
        )
    else:
        section2 = section.rstrip("\n") + "\nenabled = true\n"
    out = out[:start] + section2 + out[end:]
    changed = True
if changed:
    cfg_path.write_text(out)
    print("ensured enabled=true for codex-hud hook trust entries")
PY

echo
echo "Done. Skills available in-plugin: codex-hud-setup / codex-hud-configure"
echo "Glass float auto-follows each Codex session (SessionStart/SessionEnd)."
echo "  Close with × / Esc / ⌘W"
echo "  Manual: node \"$ROOT/dist/src/index.js\" float --cwd \"\$PWD\""
echo "  Stop:   node \"$ROOT/dist/src/index.js\" float --stop"
echo "Optional terminal companion:"
echo "  node \"$ROOT/dist/src/index.js\" watch --cwd \"\$PWD\""
echo
echo "Hook trust tip:"
echo "  On first launch after install/upgrade, Codex may show 'Review hooks'."
echo "  Choose: Trust all and continue  (not Continue without trusting)."
echo "  It should not reappear unless hooks change or the plugin is reinstalled."
echo "  This install uses a LOCAL marketplace ($ROOT) so git upgrade will not rematerialize hooks."
