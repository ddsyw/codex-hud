---
name: codex-hud-configure
description: Reconfigure codex-hud presets, layout, language, native statusline, and glass float auto-follow / focus-follow.
---

# codex-hud configure

Default install preset is **full**. Use this skill/command to switch density and float behavior later.

## Interactive (recommended)
```bash
node dist/src/index.js configure --interactive
```

## Switch preset
```bash
# full (default install): includes MCP/skills/cost/duration/cache
node dist/src/index.js configure --preset full

# essential: core activity only
node dist/src/index.js configure --preset essential

# minimal: model + context
node dist/src/index.js configure --preset minimal
```

## Other flags
```bash
node dist/src/index.js configure --layout expanded|compact
node dist/src/index.js configure --language en|zh|zh-Hant
node dist/src/index.js configure --native-statusline
```

## Glass float (1:1 with Codex)

Float pairing is **on by default** after plugin install:

```json
{ "float": { "autoFollow": true, "followFocus": true } }
```

```bash
# manual start / stop
node dist/src/index.js float --cwd "$PWD" --session <session-id>
node dist/src/index.js float --stop --session <session-id>
node dist/src/index.js float --stop

# keep always visible (disable focus hide)
node dist/src/index.js float --cwd "$PWD" --follow-focus 0

# disable auto open/close on session hooks
# edit $CODEX_HOME/plugins/codex-hud/config.json → "float": { "autoFollow": false }
```

Close the overlay with the **×** button, Esc, or ⌘W.

After changing preset, the float reloads config on the next refresh. Safest: stop/start float or open a new Codex session.

```bash
node dist/src/index.js float --stop
# next SessionStart (or manual float) picks up the new preset
```

Installed plugin example:

```bash
PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
node "$PLUGIN_ROOT/dist/src/index.js" configure --preset essential
node "$PLUGIN_ROOT/dist/src/index.js" float --cwd "$PWD"
```

## Advanced options

Edit `$CODEX_HOME/plugins/codex-hud/config.json`:

| Key | Purpose |
|-----|---------|
| `preset` / `display.*` | What lines appear |
| `lineLayout` | `expanded` \| `compact` |
| `language` | `en` \| `zh-Hans` \| `zh-Hant` |
| `float.autoFollow` | Session hooks open/close glass float |
| `float.followFocus` | Hide when Codex terminal unfocused; show on focus (macOS) |
| `nativeStatusLine.*` | Codex built-in single-line statusline |
| `thresholds.*` / `colors.*` | Context warning tones |

| Preset | Activity (tools/agents/todos) | Extra (MCP/skills/cost/…) |
|--------|-------------------------------|---------------------------|
| full | yes | yes |
| essential | yes | no |
| minimal | no (context only) | no |

## Review hooks

If Codex asks to review hooks after a reinstall/upgrade, choose **Trust all and continue**.  
Dev installs should use a **local** marketplace (`./scripts/install-local.sh`) to avoid git rematerialize loops. See `codex-hud-setup` → *Review hooks*.
