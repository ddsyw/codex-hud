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
[gpt-5.5 high] │ codex-hud  git:(main*)
Context █████░░░░░ 45%  90k/200k │ Usage ████░░░░░░ 25%
◐ Shell: git status | ✓ Edit ×2
▸ Render HUD (1/3)
```

| Preset | What you see |
|--------|----------------|
| **full** (default) | identity + context/usage + tools/agents/todos + duration / cost / skills / MCP / cache / compactions |
| **essential** | denser claude-hud-like core: identity + context/usage + tools/agents/todos |
| **minimal** | `[model]` + context bar |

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

### Remote (recommended for other users)

```bash
# 1) Add marketplace
codex plugin marketplace add ddsyw/codex-hud

# 2) Install plugin
codex plugin add codex-hud@codex-hud

# 3) Setup config (+ optional native single-line statusline)
PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
node "$PLUGIN_ROOT/dist/src/index.js" setup --preset full --native-statusline
# setup with no --preset also defaults to full
# node "$PLUGIN_ROOT/dist/src/index.js" setup --native-statusline

# 4) Start companion multi-line HUD
node "$PLUGIN_ROOT/dist/src/index.js" watch --cwd "$PWD"
# or:
# "$PLUGIN_ROOT/scripts/tmux-hud.sh"
```

In a Codex session you can also ask: `use codex-hud-setup` / `configure codex-hud`.

> Codex has no Claude-style multi-line statusline API. Plugin install enables skills + config;
> multi-line HUD still runs as a companion process (`watch` / tmux).

### Local (developers)

```bash
./scripts/install-local.sh            # defaults to full
./scripts/install-local.sh full --native-statusline
./scripts/install-local.sh essential --native-statusline
```

Manual local:

```bash
npm install && npm run build
codex plugin marketplace add "$PWD"
codex plugin add codex-hud@codex-hud
node dist/src/index.js setup --preset full --native-statusline --language zh
```

## Usage

```bash
# floating glass overlay — auto 1:1 with each Codex session via plugin hooks
# (SessionStart opens, SessionEnd / × closes). Manual:
node dist/src/index.js float --cwd "$PWD" --session <session-id>
# stop one / all:
node dist/src/index.js float --stop --session <session-id>
node dist/src/index.js float --stop

# live companion in current terminal
node dist/src/index.js watch --cwd "$PWD"

# one frame
node dist/src/index.js once --cwd "$PWD" --no-color

# tmux split (optional)
./scripts/tmux-hud.sh

# interactive configure (claude-hud:configure equivalent)
node dist/src/index.js configure --interactive
```

### Floating overlay (recommended)

Codex has no multi-line footer API. Use a **detached glass floating window** that **follows each Codex session 1:1** (plugin `SessionStart` / `SessionEnd` hooks). Close with the **×** button:

```bash
PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
node "$PLUGIN_ROOT/dist/src/index.js" float --cwd "$PWD"
```

- Starts in background and exits the launcher immediately
- Native macOS always-on-top overlay (WebKit card UI)
- Shows tools / agents / todos / MCP / skills / cost / duration
- Drag anywhere to move · `Esc` / `⌘W` closes
- Stop background worker: `node ... float --stop`
- Debug attached mode: `node ... float --foreground`

First macOS launch compiles a tiny helper with `swiftc` (one-time, requires Xcode CLT).

## Switch preset

Install defaults to **full**. Switch anytime:

```bash
# full (default): tools/agents/todos + MCP/skills/cost/duration/cache/...
node dist/src/index.js configure --preset full

# essential: denser core only (no MCP/skills/cost lines by default)
node dist/src/index.js configure --preset essential

# minimal: model + context bar
node dist/src/index.js configure --preset minimal

# interactive toggles
node dist/src/index.js configure --interactive
```

After switching, restart companion `watch` (or it picks up config on the next refresh if already running and file mtime is re-read — safest is restart):

```bash
node dist/src/index.js watch --cwd "$PWD"
```

Installed plugin path example:

```bash
PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
node "$PLUGIN_ROOT/dist/src/index.js" configure --preset essential
node "$PLUGIN_ROOT/dist/src/index.js" watch --cwd "$PWD"
```

> Note: Codex built-in `tui.status_line` only shows native items (e.g. Context %).  
> Tools / agents / MCP / cost live in the **companion HUD**, not inside the Codex footer.

### Example expanded frame

```text
OpenAI  gpt-5.5 high  codex-hud  main*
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
