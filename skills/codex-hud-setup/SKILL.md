---
name: codex-hud-setup
description: Install and configure codex-hud companion multi-line HUD for Codex, optionally enabling native tui.status_line preset.
---

# codex-hud setup

## Goal
Get the companion HUD running for the current machine and optionally configure Codex's native statusline.

Default install preset is **full** (tools/agents/todos + MCP/skills/cost/duration/cache/compactions).

## Preferred path (remote marketplace)

```bash
codex plugin marketplace add ddsyw/codex-hud
codex plugin add codex-hud@codex-hud

PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
# If version folder differs, pick latest under:
#   ls "$HOME/.codex/plugins/cache/codex-hud/codex-hud"

node "$PLUGIN_ROOT/dist/src/index.js" setup --preset full --native-statusline
# or omit --preset (defaults to full):
# node "$PLUGIN_ROOT/dist/src/index.js" setup --native-statusline

node "$PLUGIN_ROOT/dist/src/index.js" once --cwd "$PWD" --no-color

# glass float auto-follows each Codex session (1:1) after plugin install
# manual:
node "$PLUGIN_ROOT/dist/src/index.js" float --cwd "$PWD"
# close with ×, or:
node "$PLUGIN_ROOT/dist/src/index.js" float --stop

# or terminal companion / tmux
node "$PLUGIN_ROOT/dist/src/index.js" watch --cwd "$PWD"
```

## Local developer path
```bash
./scripts/install-local.sh full --native-statusline
# default with no args is also full:
# ./scripts/install-local.sh
```

## Manual local steps
1. `npm install && npm run build`
2. `codex plugin marketplace add <plugin-root-or-ddsyw/codex-hud>`
3. `codex plugin add codex-hud@codex-hud`
4. `node dist/src/index.js setup --preset full [--native-statusline] [--language zh]`
5. Verify: `node dist/src/index.js once --cwd "$PWD" --no-color`
6. Companion:
   - `node dist/src/index.js watch --cwd "$PWD"`
   - or `./scripts/tmux-hud.sh`

## Switch preset after install
```bash
node dist/src/index.js configure --preset full|essential|minimal
node dist/src/index.js configure --interactive
```

Then restart `watch`.

| Preset | Lines |
|--------|-------|
| **full** (default) | core + duration/cost/skills/MCP/cache/compactions |
| **essential** | identity + context/usage + tools/agents/todos |
| **minimal** | model + context |

## Notes
- Data source: `$CODEX_HOME/sessions`
- Config: `$CODEX_HOME/plugins/codex-hud/config.json`
- Disable: `CODEX_HUD_DISABLE=1`
- Multi-line HUD is companion-based; native Codex statusline is single-line only (e.g. Context %)
