---
name: codex-hud-configure
description: Reconfigure codex-hud with interactive or flag-based options for full claude-hud-like display settings.
---

# codex-hud configure

## Interactive (recommended)
```bash
node dist/src/index.js configure --interactive
```

## Flags
```bash
node dist/src/index.js configure --preset full|essential|minimal
node dist/src/index.js configure --layout expanded|compact
node dist/src/index.js configure --language en|zh|zh-Hant
node dist/src/index.js configure --native-statusline
```

Advanced options (edit `$CODEX_HOME/plugins/codex-hud/config.json`):
- `elementOrder`, `mergeGroups`
- `display.showUsage/showCost/showDuration/showSkills/showMcp/showMemory/showPromptCache/showEnvironment`
- `display.timeFormat`, `sevenDayThreshold`, `promptCacheTtlSeconds`
- `gitStatus.*`, `jjStatus.*`, `thresholds.*`, `colors.*`
