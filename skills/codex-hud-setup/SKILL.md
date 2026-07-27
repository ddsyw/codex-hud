---
name: codex-hud-setup
description: Install and configure codex-hud companion multi-line HUD for Codex, optionally enabling native tui.status_line preset.
---

# codex-hud setup

## Goal
Get the companion HUD running for the current machine and optionally configure Codex's native statusline.

## Steps

1. Locate the plugin root (this repository / installed plugin directory).
2. Install deps and build if needed:
   ```bash
   npm install
   npm run build
   ```
3. Run setup with a preset:
   ```bash
   node dist/index.js setup --preset essential
   ```
   Options:
   - `--preset essential|full|minimal`
   - `--native-statusline` to patch `~/.codex/config.toml` `[tui].status_line`
4. Verify one frame:
   ```bash
   node dist/index.js once --cwd "$PWD" --no-color
   ```
5. Start the companion in another terminal or tmux pane:
   ```bash
   node /absolute/path/to/codex-hud/dist/index.js watch --cwd "$PWD"
   ```
   tmux:
   ```bash
   tmux split-window -v "node /absolute/path/to/codex-hud/dist/index.js watch --cwd '$PWD'"
   ```

## Notes
- Data source is local Codex rollouts under `$CODEX_HOME/sessions` (default `~/.codex/sessions`).
- Disable temporarily with `CODEX_HUD_DISABLE=1`.
- Config lives at `$CODEX_HOME/plugins/codex-hud/config.json`.
