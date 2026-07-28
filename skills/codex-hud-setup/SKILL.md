---
name: codex-hud-setup
description: Install and configure codex-hud glass floating HUD (1:1 with Codex sessions) plus optional native tui.status_line preset.
---

# codex-hud setup

## Goal
Install codex-hud so each Codex session gets a **paired glass floating window** (tools / agents / MCP / cost / …), with optional native single-line statusline.

Default install preset is **full** (tools/agents/todos + MCP/skills/cost/duration/cache/compactions).

## What you get after setup

| Surface | Behavior |
|---------|----------|
| **Glass float (recommended)** | Auto 1:1 with each Codex session via plugin hooks (`SessionStart` open / `SessionEnd` close). Close with **×** / Esc / ⌘W. |
| **Native `tui.status_line`** | Optional single-line items inside Codex (Context % etc.). |
| **Terminal `watch` / tmux** | Optional companion if you prefer a pane instead of the float. |

## Preferred path (remote marketplace)

```bash
codex plugin marketplace add ddsyw/codex-hud
codex plugin add codex-hud@codex-hud

PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
# If version folder differs:
#   ls "$HOME/.codex/plugins/cache/codex-hud/codex-hud"

node "$PLUGIN_ROOT/dist/src/index.js" setup --preset full --native-statusline --language zh
# omit --preset → still defaults to full

# Verify one frame
node "$PLUGIN_ROOT/dist/src/index.js" once --cwd "$PWD" --no-color
```

After install, **reopen Codex** (or start a new session). The float should appear automatically for that session.

### Manual float controls
```bash
# start for a specific session (1:1)
node "$PLUGIN_ROOT/dist/src/index.js" float --cwd "$PWD" --session <session-id>

# stop one / all
node "$PLUGIN_ROOT/dist/src/index.js" float --stop --session <session-id>
node "$PLUGIN_ROOT/dist/src/index.js" float --stop

# optional terminal companion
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
6. Reopen Codex → float auto-follows; or manual `float` / `watch`

## Switch preset after install
```bash
node dist/src/index.js configure --preset full|essential|minimal
node dist/src/index.js configure --interactive
```

| Preset | Lines |
|--------|-------|
| **full** (default) | core + duration/cost/skills/MCP/cache/compactions |
| **essential** | identity + context/usage + tools/agents/todos |
| **minimal** | model + context |

## Float auto-follow

Controlled by `$CODEX_HOME/plugins/codex-hud/config.json`:

```json
{
  "float": { "autoFollow": true, "followFocus": true }
}
```

`float.autoFollow`:

- `true` (default): plugin hooks open/close the glass float per session
- `false`: hooks no-op; start manually with `float`

`float.followFocus` (default `true`, macOS):

- `true`: hide float when the bound Codex terminal/app is not frontmost; show again on focus
- `false`: keep float always visible on top

When several Codex sessions share one host (Orca / Terminal), only the **active** session’s float is shown (newest SessionStart or latest activity wins).

Hooks live in the plugin (`hooks/hooks.json` → `scripts/float-session-hook.sh`).


## Review hooks (important)

Codex may show **Review hooks** on first run after install/upgrade. This is Codex security, not a float bug.

1. Select **Trust all and continue**
2. Do **not** select *Continue without trusting* (float auto-follow will not run)
3. Prompt returns only when hooks change, or when a **git** marketplace reinstalls/upgrades the plugin

For local development, use `./scripts/install-local.sh` so the marketplace points at this checkout (local path), which avoids repeated git rematerialize → re-review cycles.

Trust is stored in `~/.codex/config.toml` under:

`[hooks.state."codex-hud@codex-hud:hooks/hooks.json:session_start:0:0"]`  
`[hooks.state."codex-hud@codex-hud:hooks/hooks.json:session_end:0:0"]`

Both should include `trusted_hash` and `enabled = true` after a successful trust.

## Notes
- Data source: `$CODEX_HOME/sessions`
- Config: `$CODEX_HOME/plugins/codex-hud/config.json`
- Disable entirely: `CODEX_HUD_DISABLE=1`
- macOS float compiles a tiny helper once with `swiftc` (Xcode CLT)
- Native Codex statusline is single-line only; multi-line detail is in the **float** (or `watch`)
