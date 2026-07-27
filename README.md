# codex-hud

Companion multi-line HUD for [Codex CLI](https://github.com/openai/codex), inspired by / aligned with [claude-hud](https://github.com/jarrodwatts/claude-hud).

## Parity note

Claude HUD injects multi-line status **inside** Claude Code via statusline API.  
Codex has no equivalent external multi-line API, so codex-hud provides:

1. **Companion multi-line HUD** (second terminal / tmux) with claude-hud-like lines
2. **Optional native single-line** `tui.status_line` preset inside Codex TUI

Feature coverage targets claude-hud’s information model (context, usage, tools, agents, todos, cost, cache, memory, skills/MCP, duration, environment), adapted to Codex rollout data.

## Visual density (claude-hud style)

claude-hud default is effectively **2 lines + optional activity**:

```text
[gpt-5.5 high] │ codex-hub  git:(main*)
Context █████░░░░░ 45%  90k/200k │ Usage ████░░░░░░ 25%
◐ Shell: git status | ✓ Edit ×2
▸ Render HUD (1/3)
```

| Preset | What you see |
|--------|----------------|
| **minimal** | `[model]` + context bar |
| **essential** (recommended) | claude-hud default density: identity + context/usage + tools/agents/todos |
| **full** | essential + duration / cost / skills / MCP / cache / compactions |

Formatting mirrors claude-hud:
- model badge: `[name effort]`
- git: `git:(branch*)` / `jj:(change)`
- tools: last 2 running + top 4 completed names (from last 20 tool events)
- context ∥ usage joined with ` │ `

## Features

| Area | Support |
|------|---------|
| Model + effort + provider + version | ✅ |
| Project path + git dirty/ahead-behind | ✅ |
| jj (opt-in) | ✅ |
| Context bar + token breakdown | ✅ |
| Usage limits (5h / 7d) | ✅ (from rollout `rate_limits`) |
| Tools activity (Shell/Edit style labels) | ✅ |
| Agents + elapsed time | ✅ |
| Todos / plan progress | ✅ |
| Skills / MCP lines | ✅ |
| Prompt-cache countdown / hit ratio | ✅ (approx from last assistant + cache tokens) |
| Estimated cost | ✅ (local token pricing table) |
| Session duration | ✅ |
| Memory (RSS) | ✅ |
| Environment (sandbox/approval) | ✅ |
| Compaction count | ✅ |
| Presets full/essential/minimal | ✅ |
| expanded/compact layouts | ✅ |
| elementOrder + mergeGroups | ✅ |
| en / zh-Hans / zh-Hant labels | ✅ |
| Interactive configure | ✅ |
| Native Codex statusline setup | ✅ |

## Install

```bash
./scripts/install-local.sh full
# or essential:
./scripts/install-local.sh essential --native-statusline
```

Manual:

```bash
npm install && npm run build
codex plugin marketplace add "$PWD"
codex plugin add codex-hud@codex-hub
node dist/src/index.js setup --preset full --native-statusline --language zh
```

## Usage

```bash
# live companion
node dist/src/index.js watch --cwd "$PWD"

# one frame
node dist/src/index.js once --cwd "$PWD" --no-color

# tmux split
./scripts/tmux-hud.sh

# interactive configure (claude-hud:configure equivalent)
node dist/src/index.js configure --interactive
```

### Example expanded frame

```text
OpenAI  gpt-5.5 high  codex-hub  main*
Context █████░░░░░ 45%  90k/200k  in 80k · cache 40k · out 2k │ Usage ████░░░░░░ 25% used (5h) | 7d ████████░░ 85% used
◐ Edit: src/index.ts | ✓ Shell ×3
◐ worker: Implement parser tests first (1m 30s)
▸ Render HUD (1/3)
MCP browser
Est. $0.12
Duration 12m 4s
```

## Configuration

`$CODEX_HOME/plugins/codex-hud/config.json`

Key options mirror claude-hud:

- `preset`, `lineLayout`, `language`, `pathLevels`, `maxWidth`, `forceMaxWidth`
- `elementOrder`, `mergeGroups`
- `display.show*` toggles (tools/agents/todos/usage/cost/duration/skills/mcp/memory/promptCache/environment/…)
- `display.timeFormat`, `sevenDayThreshold`, `usageValue`, `promptCacheTtlSeconds`
- `gitStatus.*`, `jjStatus.*`
- `thresholds.*`, `colors.*`
- `nativeStatusLine.*`

## How it works

```
Codex TUI → ~/.codex/sessions/**/rollout-*.jsonl
                 ↓
           codex-hud watch / once
                 ↓
        multi-line companion HUD
```

## Development

```bash
npm test
```

## License

MIT
