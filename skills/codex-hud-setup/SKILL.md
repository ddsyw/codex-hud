---
name: codex-hud-setup
description: Install and configure codex-hud companion multi-line HUD for Codex, optionally enabling native tui.status_line preset.
---

# codex-hud setup

## Goal
Get the companion HUD running for the current machine and optionally configure Codex's native statusline.

## Preferred path
```bash
./scripts/install-local.sh essential
# or with native statusline
./scripts/install-local.sh essential --native-statusline
```

## Manual steps
1. `npm install && npm run build`
2. `codex plugin marketplace add <plugin-root>`
3. `codex plugin add codex-hud@codex-hub`
4. `node dist/src/index.js setup --preset essential [--native-statusline] [--language zh]`
5. Verify: `node dist/src/index.js once --cwd "$PWD" --no-color`
6. Companion:
   - `node dist/src/index.js watch --cwd "$PWD"`
   - or `./scripts/tmux-hud.sh`

## Notes
- Data source: `$CODEX_HOME/sessions`
- Config: `$CODEX_HOME/plugins/codex-hud/config.json`
- Disable: `CODEX_HUD_DISABLE=1`
