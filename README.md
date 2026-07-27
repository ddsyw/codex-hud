# codex-hud

Companion multi-line HUD for [Codex CLI](https://github.com/openai/codex), inspired by [claude-hud](https://github.com/jarrodwatts/claude-hud).

Codex does not expose Claude Code’s external multi-line statusline command API. **codex-hud** therefore:

1. Renders a **companion terminal HUD** by reading local session rollouts under `~/.codex/sessions`
2. Optionally configures Codex’s **native single-line** `tui.status_line`

## Features

- Model + reasoning effort
- Project path + git branch / dirty marker
- Context bar + token usage
- Recent tool activity
- Sub-agent activity (`spawn_agent` / `close_agent`)
- Plan/todo progress from `update_plan`
- Presets: `full` / `essential` / `minimal`
- Layouts: `expanded` / `compact`
- Labels: English / 中文 (`--language zh`)

## Quick install (local)

```bash
./scripts/install-local.sh essential
# optional native statusline:
./scripts/install-local.sh essential --native-statusline
```

This builds the CLI, registers a local marketplace (`codex-hub`), installs the plugin when possible, and writes config.

Manual equivalent:

```bash
npm install && npm run build
codex plugin marketplace add "$PWD"
codex plugin add codex-hud@codex-hub
node dist/src/index.js setup --preset essential
```

## Usage

One-shot frame:

```bash
node dist/src/index.js once --cwd "$PWD" --no-color
```

Live companion:

```bash
node dist/src/index.js watch --cwd "$PWD"
```

tmux helper (split current session, or create one):

```bash
./scripts/tmux-hud.sh
# or
./scripts/tmux-hud.sh /path/to/project
```

Configure later:

```bash
node dist/src/index.js configure --preset full --layout compact --language zh
node dist/src/index.js configure --native-statusline
```

## Configuration

`$CODEX_HOME/plugins/codex-hud/config.json`

```json
{
  "preset": "essential",
  "lineLayout": "expanded",
  "language": "en",
  "pathLevels": 1,
  "refreshMs": 300,
  "display": {
    "showGit": true,
    "showDirty": true,
    "showTools": true,
    "showAgents": true,
    "showTodos": true,
    "showContextBar": true,
    "showTokens": true,
    "showModel": true,
    "showProject": true
  }
}
```

Environment:

| Variable | Effect |
|----------|--------|
| `CODEX_HOME` | Codex home directory |
| `CODEX_HUD_DISABLE=1` | Disable HUD output |
| `NO_COLOR` | Disable ANSI colors |

## How it works

```
Codex TUI → ~/.codex/sessions/**/rollout-*.jsonl
                 ↓
           codex-hud watch
                 ↓
        multi-line companion HUD
```

## Native statusline preset

```toml
[tui]
status_line = ["model-with-reasoning", "context-used", "git-branch", "task-progress", "current-dir"]
status_line_use_colors = true
```

## Development

```bash
npm install
npm test
```

## License

MIT
