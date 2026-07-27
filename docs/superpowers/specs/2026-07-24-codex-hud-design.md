# codex-hud Design

**Date:** 2026-07-24  
**Status:** Approved for implementation planning  
**Inspired by:** [jarrodwatts/claude-hud](https://github.com/jarrodwatts/claude-hud)

## Problem

Claude HUD gives Claude Code users a persistent, multi-line status view: model/project/git, context health, tool activity, agent status, and todo progress. Codex users need the same situational awareness.

Codex already has a native single-line `tui.status_line` made of built-in items, but it does **not** expose Claude Code's external statusline command API (stdin JSON → multi-line stdout under the prompt). A faithful multi-line HUD therefore cannot be injected into the Codex TUI footer today.

## Goals

1. Deliver a **Codex plugin** named `codex-hud`.
2. Provide a **companion terminal HUD** that renders multi-line status by reading local Codex session rollouts.
3. Optionally configure Codex's **native `tui.status_line`** preset for users who want in-TUI single-line status.
4. Cover an **Essential** feature set in v1: model, project/path, git, context bar/tokens, recent tools activity, plan/todo progress, presets, expanded/compact layouts.
5. Stay **local-only**: no network calls, no credential scraping, private file permissions for config/cache.

## Non-Goals (v1)

- Multi-agent spawn tracking detail (beyond whatever appears as normal tools)
- Cost estimation / pricing tables
- Prompt-cache countdown
- jujutsu (`jj`) VCS support
- i18n label packs (English labels only)
- `--extra-cmd` arbitrary shell injection
- External usage snapshot sidecar files
- Patching or forking the Codex binary/TUI
- Hooks-based live state machine (reserved for a later iteration)

## User Choices Captured

| Decision | Choice |
|----------|--------|
| Presentation | Hybrid: companion multi-line HUD + optional native statusline preset |
| Packaging | Codex plugin |
| Scope | Essential (not full claude-hud parity, not minimal-only) |

## Architecture

```
┌────────────────────────────┐
│ Codex TUI                  │
│  - native tui.status_line  │  (optional preset from setup)
│  - writes session rollouts │
└─────────────┬──────────────┘
              │ ~/.codex/sessions/**/rollout-*.jsonl
              ▼
┌────────────────────────────┐
│ codex-hud companion        │
│  watch / once              │
│  1. discover active session│
│  2. incremental parse      │
│  3. git status             │
│  4. load config            │
│  5. render HUD → stdout    │
└────────────────────────────┘
```

### Why session-tail, not hooks

- Rollouts already contain `token_count`, `function_call`, `function_call_output`, model/cwd metadata, and `update_plan` tool usage.
- Avoids installing always-on PreToolUse/PostToolUse hooks (trust friction, per-tool latency).
- Matches claude-hud's transcript-driven model adapted to Codex's rollout format.

### Companion placement

The companion runs in a **second terminal or tmux pane**. Setup skill prints the exact command. Auto-launching a GUI terminal is out of scope for v1.

## Package Layout

Repository root is both the product source and the Codex plugin root:

```
codex-hud/   # repo name; plugin name remains codex-hud
├── .codex-plugin/
│   └── plugin.json
├── skills/
│   ├── codex-hud-setup/
│   │   └── SKILL.md
│   └── codex-hud-configure/
│       └── SKILL.md
├── scripts/
│   └── setup-native-statusline.mjs   # optional config.toml helper
├── src/
│   ├── index.ts                      # CLI entry
│   ├── watch.ts                      # live refresh loop
│   ├── session/
│   │   ├── discover.ts               # find active rollout for cwd
│   │   └── parse-rollout.ts          # incremental JSONL parse
│   ├── git.ts
│   ├── config.ts
│   ├── render/
│   │   ├── index.ts
│   │   ├── context-bar.ts
│   │   ├── tools-line.ts
│   │   ├── todos-line.ts
│   │   └── identity-line.ts
│   └── types.ts
├── dist/                             # build output
├── tests/
├── package.json
├── tsconfig.json
├── README.md
└── docs/superpowers/specs/...
```

### Plugin manifest (conceptual)

- `name`: `codex-hud`
- `skills`: `./skills/`
- Interface metadata: Developer Tools, local monitoring, setup prompts
- No MCP servers required for v1
- No network-facing apps

## CLI Surface

```bash
codex-hud watch [--cwd <path>] [--session <id|path>] [--interval-ms 300]
codex-hud once  [--cwd <path>] [--session <id|path>]
codex-hud setup [--native-statusline] [--preset essential|full|minimal]
codex-hud --help
```

- `watch`: clear/redraw multi-line HUD on interval or file change.
- `once`: print one frame and exit (used by tests and setup verification).
- `setup`: write default config under `~/.codex/plugins/codex-hud/`, optionally patch `~/.codex/config.toml` `[tui].status_line`.

Environment:
- `CODEX_HUD_DISABLE=1` → no output (companion stays quiet)
- `CODEX_HOME` respected (default `~/.codex`)

## Data Model

### Session discovery

Order of preference:

1. Explicit `--session` path or session id
2. Newest rollout under `$CODEX_HOME/sessions` whose `session_meta.payload.cwd` matches `--cwd` / `process.cwd()` (exact, then parent match)
3. Fallback: globally newest rollout modified within a freshness window (default 2h); if none, render idle/init frame

### Parsed session state

```ts
interface SessionSnapshot {
  sessionId: string;
  cwd?: string;
  model?: string;
  reasoningEffort?: string;
  cliVersion?: string;
  contextWindow?: number;
  totalTokens?: number;
  inputTokens?: number;
  outputTokens?: number;
  cachedInputTokens?: number;
  tools: ToolEntry[];
  todos: TodoItem[];
  lastEventAt?: string;
  rateLimits?: RateLimitInfo | null;
}

interface ToolEntry {
  name: string;
  status: 'running' | 'done' | 'error';
  summary?: string;
  count?: number;
  startedAt?: number;
  endedAt?: number;
}

interface TodoItem {
  step: string;
  status: 'pending' | 'in_progress' | 'completed';
}
```

### Rollout events consumed

| Event | Use |
|-------|-----|
| `session_meta` | session id, cwd, cli version, provider |
| `turn_context` | cwd, model, reasoning effort, sandbox/approval |
| `event_msg.token_count` | context window + cumulative tokens + rate_limits if any |
| `response_item.function_call` | tool start |
| `response_item.function_call_output` | tool end / error heuristic |
| `response_item.function_call` where `name === 'update_plan'` | todos |

Unknown event types are ignored safely.

### Git status

Optional (default on):

- branch name
- dirty marker `*` when worktree has changes
- ahead/behind off by default (config toggle)

Uses bounded `git` subprocess with timeout; failures hide the git segment.

## Rendering

### Expanded layout (default Essential)

```
gpt-5.5 high  codex-hud  main*
Context ████░░░░░░ 18%  46k/258k
◐ exec_command: git status | ✓ apply_patch ×2 | ✓ exec_command ×5
▸ Discover session format (2/4)
```

### Compact layout

```
gpt-5.5 high │ codex-hud main* │ Ctx 18% │ Tools 1 run / 7 done │ Plan 2/4
```

### Context bar

- Percent used = `totalTokens / contextWindow` when both known
- Colors: green → yellow → red using thresholds (defaults 60 / 80)
- If context unknown, hide bar and show tokens only when available

### Tools line

- Show currently running tools first (`◐ name: summary`)
- Collapse completed tools by name with counts (`✓ apply_patch ×2`)
- Cap visible entries; overflow as `+N more`
- Summaries truncated/sanitized (paths and short command heads only)

### Todos line

- Prefer single in-progress step: `▸ <step> (done/total)`
- If none in progress, show next pending or completion summary
- Hidden when no plan exists

### Width / ANSI

- Detect terminal width; truncate with ellipsis
- ANSI colors enabled when stdout is a TTY; `--no-color` / `NO_COLOR` respected
- Redraw strategy: full-frame clear for simplicity in v1

## Configuration

Path: `$CODEX_HOME/plugins/codex-hud/config.json`

```json
{
  "preset": "essential",
  "lineLayout": "expanded",
  "pathLevels": 1,
  "refreshMs": 300,
  "display": {
    "showGit": true,
    "showDirty": true,
    "showAheadBehind": false,
    "showTools": true,
    "showTodos": true,
    "showTokens": true,
    "showContextBar": true,
    "showModel": true,
    "showProject": true
  },
  "thresholds": {
    "contextWarning": 60,
    "contextCritical": 80
  },
  "nativeStatusLine": {
    "enabled": false,
    "items": [
      "model-with-reasoning",
      "context-used",
      "git-branch",
      "task-progress",
      "current-dir"
    ]
  }
}
```

### Presets

| Preset | Companion shows |
|--------|-----------------|
| **Full** | identity + context/tokens + tools + todos + git dirty |
| **Essential** | identity + context/tokens + tools + todos + git |
| **Minimal** | model + context bar only |

Presets set `display.*` flags; users can override flags afterward via configure skill / manual JSON edit.

## Native statusline integration

When `setup --native-statusline` (or config `nativeStatusLine.enabled`) is chosen:

1. Read `~/.codex/config.toml` if present
2. Ensure `[tui]` table exists
3. Set `status_line` to the configured item list
4. Keep `status_line_use_colors = true` unless already explicitly false
5. Do **not** rewrite unrelated config keys
6. Write a `.bak` backup only if the file is modified

This is additive UX, not required for companion HUD.

## Skills

### `codex-hud-setup`

Guided first-run:

1. Build or locate CLI entry (`node <plugin>/dist/index.js` or bin)
2. Write default config (preset choice)
3. Optionally enable native statusline patch
4. Verify with `codex-hud once`
5. Print companion launch snippet (plain terminal + tmux example)

### `codex-hud-configure`

Re-run preset/layout/display toggles without reinstalling. Preserve unknown/advanced keys in config JSON.

## Security & Privacy

- Local filesystem only
- Reads: session rollouts, git metadata, config.toml (for optional patch), plugin config/cache
- Writes: plugin config/cache under `$CODEX_HOME/plugins/codex-hud/` with mode `0600` / dir `0700` on POSIX
- Never prints full secrets from tool args; summaries are truncated/sanitized
- No network requests

## Testing Strategy

- Unit tests for rollout parsing fixtures (synthetic JSONL)
- Render snapshot tests for expanded/compact/minimal frames
- Session discovery tests with temp CODEX_HOME trees
- Config load/merge/preset tests
- Native statusline TOML patch tests on temp files
- `npm test` via Node test runner after `tsc`

## Implementation Phases

1. Scaffold plugin + TS project — package.json, tsconfig, plugin.json, README skeleton
2. Rollout parser + discovery — fixtures and unit tests
3. Renderer — identity/context/tools/todos, presets, width
4. CLI watch/once/setup — refresh loop, config write, optional TOML patch
5. Skills + docs — setup/configure skills, user README, examples
6. Polish — disable env, NO_COLOR, error resilience, packaging notes

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Rollout schema drift across Codex versions | Defensive parsing; ignore unknown fields; fixture tests per observed schema |
| Wrong session selected when multiple Codex windows open | Prefer cwd match + recent mtime; allow `--session` override |
| Companion feels laggy | Default 300ms refresh; also react to file size/mtime changes |
| Native TOML patch corrupts config | Minimal structured edit; backup on change; never delete unknown keys |
| Plugin install without build step | Ship prebuilt `dist/` or document `npm run build` in setup skill |

## Success Criteria

- With Codex running in project A and companion `watch --cwd A`, HUD shows model, context %, recent tools, and plan progress when present
- `setup --native-statusline` produces a valid Codex statusline config using built-in items
- Essential preset matches the intended information density without agents/cost/i18n scope creep
- Test suite passes offline

## Open Follow-ups (post-v1)

- Hooks-assisted live tool state for sub-second active markers
- Agents line from multi-agent spawn events
- Chinese labels
- Cost / rate-limit richer windows when API provides them
- Marketplace publication beyond local path install
