---
name: codex-hud-configure
description: Reconfigure codex-hud preset, layout, and native statusline options without reinstalling.
---

# codex-hud configure

## Goal
Update HUD display preferences for an already installed codex-hud.

## Steps

1. Read current config from `$CODEX_HOME/plugins/codex-hud/config.json` if present.
2. Ask (or infer) desired:
   - preset: `essential` | `full` | `minimal`
   - layout: `expanded` | `compact`
   - whether native statusline should be enabled
3. Apply changes:
   - For preset switch, run:
     ```bash
     node dist/index.js setup --preset <preset> [--native-statusline]
     ```
   - For advanced edits, modify config JSON fields:
     - `lineLayout`
     - `display.*`
     - `thresholds.*`
     - `nativeStatusLine.items`
4. Preserve unknown keys when hand-editing JSON.
5. Verify with:
   ```bash
   node dist/index.js once --cwd "$PWD" --no-color
   ```

## Preset meanings
- **minimal**: model + context bar
- **essential**: model/project/git + context + tools + todos
- **full**: essential + ahead/behind git counts
