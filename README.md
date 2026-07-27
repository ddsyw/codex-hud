# codex-hud

Companion multi-line HUD for [Codex CLI](https://github.com/openai/codex), inspired by [claude-hud](https://github.com/jarrodwatts/claude-hud).

Codex does not expose Claude Code's external multi-line statusline command API. **codex-hud** therefore:

1. Renders a **companion terminal HUD** by reading local session rollouts under `~/.codex/sessions`
2. Optionally configures Codex's **native single-line** `tui.status_line`

## Features (Essential)

- Model + reasoning effort
- Project path + git branch / dirty marker
- Context bar + token usage
- Recent tool activity (running + completed counts)
- Plan/todo progress from `update_plan`
- Presets: `full` / `essential` / `minimal`
- Layouts: `expanded` / `compact`

## Install (local plugin)

```bash
git clone <this-repo> codex-hud
cd codex-hud
npm install
npm run build
```

Add a local marketplace entry pointing at this repo (or install via your preferred Codex plugin flow), then run setup:

```bash
node dist/index.js setup --preset essential
# optional native statusline:
node dist/index.js setup --preset essential --native-statusline
```

## Usage

In a second terminal / tmux pane:

```bash
node dist/index.js watch --cwd /path/to/project
```

One-shot frame (tests / scripts):

```bash
node dist/index.js once --cwd /path/to/project --no-color
```

### tmux

```bash
tmux split-window -v "node /path/to/codex-hud/dist/index.js watch --cwd '$PWD'"
```

## Configuration

`$CODEX_HOME/plugins/codex-hud/config.json` (default `~/.codex/plugins/codex-hud/config.json`)

```json
{
  "preset": "essential",
  "lineLayout": "expanded",
  "pathLevels": 1,
  "refreshMs": 300,
  "display": {
    "showGit": true,
    "showDirty": true,
    "showTools": true,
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

Parsed event types:

- `session_meta`, `turn_context`
- `event_msg.token_count` / `task_started`
- `response_item.function_call` / `function_call_output`
- `update_plan` tool arguments → todos

## Native statusline preset

When enabled, setup writes:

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
