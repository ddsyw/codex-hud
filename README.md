# codex-hud

Companion multi-line HUD for [Codex CLI](https://github.com/openai/codex), inspired by / aligned with [claude-hud](https://github.com/jarrodwatts/claude-hud).

## Parity note

Claude HUD injects multi-line status **inside** Claude Code via statusline API.  
Codex has no equivalent external multi-line API, so codex-hud provides:

1. **Glass floating HUD** (recommended) — auto **1:1** with each Codex session via plugin hooks
2. **Companion multi-line HUD** (second terminal / tmux) as an alternative
3. **Optional native single-line** `tui.status_line` preset inside Codex TUI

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
| Glass float (1:1 session pair, × close) | ✅ |
| SessionStart / SessionEnd auto-follow | ✅ |
| Focus follow (hide when Codex unfocused, macOS) | ✅ |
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
node "$PLUGIN_ROOT/dist/src/index.js" setup --preset full --native-statusline --language zh
# setup with no --preset also defaults to full

# 4) Reopen Codex (or start a new session)
# Glass float auto-opens 1:1 via SessionStart / SessionEnd hooks.
# Close with the × button (or Esc / ⌘W).
```

In a Codex session you can also ask: `use codex-hud-setup` / `configure codex-hud`.

> Codex has no Claude-style multi-line statusline API. Plugin install enables **skills + hooks + config**.
> The recommended multi-line UI is the **glass float** (auto per session). `watch` / tmux remain available.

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

Codex has no multi-line footer API. Use a **detached glass floating window** that **follows each Codex session 1:1**:

| Event | Float |
|-------|--------|
| Codex `SessionStart` | Opens a window bound to that `session_id` + terminal |
| Codex terminal tab/window focused | Float visible for **that** session (default **top-right**, draggable) |
| Switch to another app, or an iTerm/Terminal tab without Codex | Float **hides** (`float.followFocus`, TTY/title match) |
| Switch to another Codex tab/window | Shows **that session's** float |
| Switch back to Codex terminal | Float **reappears** |
| Switch to another Codex window/project | Shows **that** session’s float (not the old one) |
| Codex process / `SessionEnd` | Float closes |
| Click **×** / Esc / ⌘W | Closes this window |
| Second Codex session | Second window (slight offset) |

Hooks ship with the plugin (`hooks/hooks.json`). Config flag:

```json
{ "float": { "autoFollow": true, "followFocus": true } }
```


Manual controls:

```bash
PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
node "$PLUGIN_ROOT/dist/src/index.js" float --cwd "$PWD" --session <session-id>
node "$PLUGIN_ROOT/dist/src/index.js" float --stop --session <session-id>
node "$PLUGIN_ROOT/dist/src/index.js" float --stop
node "$PLUGIN_ROOT/dist/src/index.js" float --foreground   # debug, attached
node "$PLUGIN_ROOT/dist/src/index.js" float --follow-focus 0  # keep always visible
```

- Starts in background; launcher returns immediately
- Native macOS always-on-top overlay (WebKit glass card)
- Shows tools / agents / todos / MCP / skills / cost / duration
- Drag anywhere to move
- First macOS launch compiles a tiny helper with `swiftc` (Xcode CLT, one-time)

### SessionStart hook exit 127

If Codex shows `SessionStart hook (failed) hook exited with code 127`, the hook binary/script was not found.

Codex runs plugin hooks with **`cwd` = your project directory** via `$SHELL -lc <command>` (not the plugin root). A bare `./scripts/...` path therefore only works inside this repo.

codex-hud hooks use:

```json
{
  "type": "command",
  "command": "\"${PLUGIN_ROOT}/scripts/float-session-hook.sh\"",
  "timeout": 20
}
```

Codex substitutes `${PLUGIN_ROOT}` before spawn. The script also uses `#!/bin/bash` (not `env bash`) and resolves `node` by absolute path because hook `PATH` is minimal.

`SessionEnd` timeouts are capped at **3s** by Codex (you may see `clamping SessionEnd hook timeout to 3s`).

After changing hooks, reopen Codex and **Trust** hooks once if prompted.

### Review hooks on startup

Codex shows **Review hooks** when a hook is **new or changed**. Plugin hooks run outside the sandbox, so trust is required once.

codex-hud registers:

- `SessionStart` → open glass float for this session
- `SessionEnd` → close that session’s float

**What to do**

1. Choose **Trust all and continue** (do **not** choose *Continue without trusting*)
2. After a successful trust, the prompt should not return on every launch
3. It **will** return again if:
   - hook files change (`hooks/hooks.json` / `scripts/float-session-hook.sh`)
   - the plugin is reinstalled or upgraded from a **git** marketplace
   - trust rows under `[hooks.state."codex-hud@codex-hud:..."]` are missing `enabled = true`

**Developers:** prefer a **local** marketplace so git refresh does not rematerialize hooks:

```bash
./scripts/install-local.sh
# or:
codex plugin marketplace remove codex-hud
codex plugin marketplace add "$PWD"
codex plugin add codex-hud@codex-hud
```

Trust state lives in `~/.codex/config.toml`:

```toml
[hooks.state."codex-hud@codex-hud:hooks/hooks.json:session_start:0:0"]
trusted_hash = "sha256:…"
enabled = true

[hooks.state."codex-hud@codex-hud:hooks/hooks.json:session_end:0:0"]
trusted_hash = "sha256:…"
enabled = true
```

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

After switching, the float reloads config on the next refresh. Safest: stop/start float or open a new Codex session:

```bash
node dist/src/index.js float --stop
# next session (or manual float) uses the new preset
```

Installed plugin path example:

```bash
PLUGIN_ROOT="$HOME/.codex/plugins/cache/codex-hud/codex-hud/0.2.0"
node "$PLUGIN_ROOT/dist/src/index.js" configure --preset essential
# reopen Codex session, or:
node "$PLUGIN_ROOT/dist/src/index.js" float --cwd "$PWD"
```

> Note: Codex built-in `tui.status_line` only shows native items (e.g. Context %).  
> Tools / agents / MCP / cost live in the **glass float** (or `watch`), not inside the Codex footer.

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
- `float.autoFollow` (default `true` — session hooks open/close glass float)
- `float.followFocus` (default `true` — hide float when bound Codex terminal/app is unfocused, macOS)

## How it works

```
Codex TUI
  ├─ SessionStart/SessionEnd hooks  →  codex-hud hook  →  glass float (1:1)
  ├─ terminal/app focus (macOS)     →  followFocus show/hide active float
  └─ ~/.codex/sessions/**/rollout-*.jsonl
              ↓
     codex-hud float / watch / once
              ↓
     multi-line HUD (overlay or terminal)
```

## Development

```bash
npm test
```

## License

MIT
