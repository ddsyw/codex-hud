---
name: codex-hud-configure
description: Reconfigure codex-hud with interactive or flag-based options for full claude-hud-like display settings.
---

# codex-hud configure

Default install preset is **full**. Use this skill/command to switch density later.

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

After changing preset, restart companion:

```bash
node dist/src/index.js watch --cwd "$PWD"
```

Installed plugin example:

```bash
PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
node "$PLUGIN_ROOT/dist/src/index.js" configure --preset essential
```

Advanced options (edit `$CODEX_HOME/plugins/codex-hud/config.json`):
- `elementOrder`, `mergeGroups`
- `display.showUsage/showCost/showDuration/showSkills/showMcp/showMemory/showPromptCache/showEnvironment`
- `display.timeFormat`, `sevenDayThreshold`, `promptCacheTtlSeconds`
- `gitStatus.*`, `jjStatus.*`, `thresholds.*`, `colors.*`

## What each preset shows
| Preset | showTools/Agents/Todos | showMcp/Skills/Cost/Duration/Cache |
|--------|------------------------|-------------------------------------|
| full | yes | yes |
| essential | yes | no |
| minimal | no (context only) | no |
