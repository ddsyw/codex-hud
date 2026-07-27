import { estimateCostUsd, formatUsd } from './cost.js';
import { contextPercent, formatTokens, projectLabel } from './render/format.js';
import { formatDuration } from './render/time.js';
import { getLabels } from './i18n/labels.js';
import type { AgentEntry, GitStatus, HudConfig, SessionSnapshot, ToolEntry } from './types.js';
import type { HudState } from './hud-state.js';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toolLabel(t: ToolEntry): string {
  return t.displayName || t.name || 'tool';
}

function contextTone(pct: number | null, config: HudConfig): string {
  if (pct === null) return 'ok';
  if (pct >= config.thresholds.contextCritical) return 'crit';
  if (pct >= config.thresholds.contextWarning) return 'warn';
  return 'ok';
}

function runningTools(tools: ToolEntry[]): ToolEntry[] {
  return tools.filter((t) => t.status === 'running').slice(-3);
}

function doneSummary(tools: ToolEntry[]): string {
  const recent = tools.filter((t) => t.status !== 'running').slice(-20);
  const counts = new Map<string, number>();
  for (const t of recent) {
    const key = toolLabel(t);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, n]) => `${name}×${n}`)
    .join(' · ');
}

function agentLine(agents: AgentEntry[], now: number): string {
  const running = agents.filter((a) => a.status === 'running').slice(-2);
  if (!running.length) {
    const done = agents.filter((a) => a.status === 'done').length;
    return done ? `${done} finished` : '';
  }
  return running
    .map((a) => {
      const elapsed = a.startedAt ? formatDuration(now - a.startedAt) : '';
      const summary = a.summary ? `: ${a.summary}` : '';
      return `${a.agentType}${summary}${elapsed ? ` (${elapsed})` : ''}`;
    })
    .join(' · ');
}

export function renderFloatHtml(state: HudState, now = Date.now()): string {
  const { snapshot, git, config, discovered } = state;
  const labels = getLabels(config.language);
  const pct = contextPercent(snapshot.totalTokens, snapshot.contextWindow);
  const tone = contextTone(pct, config);
  const project = projectLabel(snapshot.cwd, config.pathLevels) ?? 'codex';
  const model = snapshot.model ?? '—';
  const effort = snapshot.reasoningEffort ? ` · ${snapshot.reasoningEffort}` : '';
  const branch = git?.branch ? `${git.vcs === 'jj' ? 'jj' : 'git'}:${git.branch}${git.dirty ? '*' : ''}` : '';
  const fill = pct === null ? 0 : Math.max(0, Math.min(100, pct));
  const tokenText =
    snapshot.totalTokens !== undefined || snapshot.contextWindow !== undefined
      ? `${formatTokens(snapshot.totalTokens)} / ${formatTokens(snapshot.contextWindow)}`
      : '';

  const cost = config.display.showCost
    ? estimateCostUsd({
        inputTokens: snapshot.inputTokens,
        cachedInputTokens: snapshot.cachedInputTokens,
        outputTokens: snapshot.outputTokens,
        sessionInputTokens: snapshot.sessionInputTokens,
        sessionOutputTokens: snapshot.sessionOutputTokens,
        contextWindow: snapshot.contextWindow,
      })
    : null;

  const duration =
    config.display.showDuration && snapshot.sessionStartedAt
      ? formatDuration(now - Date.parse(snapshot.sessionStartedAt))
      : null;

  const toolsRunning = config.display.showTools ? runningTools(snapshot.tools) : [];
  const toolsDone = config.display.showTools ? doneSummary(snapshot.tools) : '';
  const agents = config.display.showAgents ? agentLine(snapshot.agents ?? [], now) : '';
  const todos = config.display.showTodos ? snapshot.todos : [];
  const todoDone = todos.filter((t) => t.status === 'completed').length;
  const todoActive = todos.find((t) => t.status === 'in_progress') ?? todos.find((t) => t.status === 'pending');
  const mcp = config.display.showMcp ? (snapshot.mcpServers ?? []).slice(0, 4) : [];
  const skills = config.display.showSkills ? (snapshot.skills ?? []).slice(0, 4) : [];

  const status = discovered ? 'live' : 'idle';

  const toolChips = toolsRunning
    .map((t) => `<span class="chip run">${esc(toolLabel(t))}</span>`)
    .join('');
  const mcpChips = mcp.map((m) => `<span class="chip mcp">${esc(m)}</span>`).join('');
  const skillChips = skills.map((s) => `<span class="chip skill">${esc(s)}</span>`).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>codex-hud</title>
<style>
  :root {
    color-scheme: dark;
    --bg0: rgba(12, 16, 28, 0.72);
    --bg1: rgba(22, 30, 48, 0.55);
    --stroke: rgba(255,255,255,0.10);
    --text: #f3f5f7;
    --muted: rgba(243,245,247,0.62);
    --faint: rgba(243,245,247,0.38);
    --ok: #34d399;
    --warn: #fbbf24;
    --crit: #fb7185;
    --accent: #6ee7b7;
    --blue: #93c5fd;
    --purple: #c4b5fd;
  }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: transparent !important;
    font: 12.5px/1.35 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif;
    color: var(--text);
    -webkit-user-select: none;
    user-select: none;
  }
  body { padding: 10px; }
  .shell {
    position: relative;
    border-radius: 18px;
    padding: 1px;
    background:
      linear-gradient(135deg, rgba(110,231,183,0.45), rgba(147,197,253,0.18) 40%, rgba(196,181,253,0.28));
    box-shadow:
      0 18px 50px rgba(0,0,0,0.35),
      0 2px 8px rgba(0,0,0,0.2);
  }
  .card {
    position: relative;
    border-radius: 17px;
    background:
      radial-gradient(120% 80% at 0% 0%, rgba(52,211,153,0.12), transparent 55%),
      radial-gradient(100% 80% at 100% 0%, rgba(147,197,253,0.10), transparent 50%),
      linear-gradient(180deg, var(--bg1), var(--bg0));
    border: 1px solid var(--stroke);
    backdrop-filter: blur(28px) saturate(160%);
    -webkit-backdrop-filter: blur(28px) saturate(160%);
    padding: 12px 14px 12px;
    min-height: 120px;
  }
  .top {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    margin-bottom: 10px;
  }
  .brand {
    display: flex; align-items: center; gap: 8px; min-width: 0;
  }
  .dot {
    width: 8px; height: 8px; border-radius: 99px;
    background: ${status === 'live' ? 'var(--ok)' : 'var(--faint)'};
    box-shadow: 0 0 0 4px ${status === 'live' ? 'rgba(52,211,153,0.15)' : 'transparent'};
  }
  .title {
    font-weight: 650; letter-spacing: 0.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .sub {
    color: var(--muted); font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .pill {
    flex: 0 0 auto;
    padding: 4px 9px;
    border-radius: 999px;
    background: rgba(255,255,255,0.06);
    border: 1px solid rgba(255,255,255,0.08);
    color: var(--accent);
    font-weight: 600;
    font-size: 11.5px;
    max-width: 46%;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .meta {
    display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;
  }
  .tag {
    color: var(--muted);
    background: rgba(255,255,255,0.04);
    border: 1px solid rgba(255,255,255,0.06);
    border-radius: 8px;
    padding: 3px 7px;
    font-size: 11px;
  }
  .section { margin-top: 8px; }
  .label {
    color: var(--faint); font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 5px;
  }
  .bar-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
  .bar-val { font-variant-numeric: tabular-nums; font-weight: 650; }
  .bar-val.ok { color: var(--ok); }
  .bar-val.warn { color: var(--warn); }
  .bar-val.crit { color: var(--crit); }
  .track {
    height: 8px; border-radius: 99px; background: rgba(255,255,255,0.08); overflow: hidden;
  }
  .fill {
    height: 100%; width: ${fill.toFixed(1)}%;
    border-radius: 99px;
    background: linear-gradient(90deg,
      ${tone === 'crit' ? '#fb7185' : tone === 'warn' ? '#fbbf24' : '#34d399'},
      ${tone === 'crit' ? '#f43f5e' : tone === 'warn' ? '#f59e0b' : '#6ee7b7'});
    box-shadow: 0 0 12px ${tone === 'crit' ? 'rgba(251,113,133,0.35)' : 'rgba(52,211,153,0.28)'};
  }
  .token { color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip {
    border-radius: 999px; padding: 3px 8px; font-size: 11px;
    border: 1px solid rgba(255,255,255,0.08);
    background: rgba(255,255,255,0.05);
    color: var(--text);
  }
  .chip.run { color: #fde68a; border-color: rgba(251,191,36,0.25); background: rgba(251,191,36,0.10); }
  .chip.mcp { color: var(--blue); border-color: rgba(147,197,253,0.25); background: rgba(147,197,253,0.10); }
  .chip.skill { color: var(--purple); border-color: rgba(196,181,253,0.25); background: rgba(196,181,253,0.10); }
  .line { color: var(--muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .line strong { color: var(--text); font-weight: 600; }
  .footer {
    display: flex; justify-content: space-between; gap: 8px; margin-top: 10px; padding-top: 8px;
    border-top: 1px solid rgba(255,255,255,0.06);
    color: var(--muted); font-size: 11px; font-variant-numeric: tabular-nums;
  }
  .empty { color: var(--faint); font-size: 12px; padding: 8px 0 2px; }

  .close {
    position: absolute; top: 10px; right: 10px; z-index: 5;
    width: 28px; height: 28px; border-radius: 999px;
    border: 1px solid rgba(255,255,255,0.18);
    background: rgba(255,255,255,0.10);
    color: rgba(243,245,247,0.92);
    font: 700 16px/26px ui-sans-serif, system-ui, sans-serif;
    text-align: center; cursor: pointer; user-select: none;
    box-shadow: 0 4px 14px rgba(0,0,0,0.25);
  }
  .close:hover { background: rgba(251,113,133,0.28); color: #fecdd3; border-color: rgba(251,113,133,0.45); }
  .close:active { transform: scale(0.96); }
</style>
</head>
<body>
  <div class="shell">
    <div class="card">
      <div class="close" title="关闭 / Close (Esc)" role="button" aria-label="Close"
           onclick="try{window.webkit.messageHandlers.hud.postMessage('close')}catch(e){}">×</div>
      <div class="top">
        <div class="brand">
          <div class="dot"></div>
          <div style="min-width:0">
            <div class="title">${esc(project)}</div>
            <div class="sub">${esc(branch || (discovered ? 'Codex session' : 'Waiting for Codex…'))}</div>
          </div>
        </div>
        <div class="pill" title="model">${esc(model)}${esc(effort)}</div>
      </div>

      ${
        config.display.showContextBar
          ? `<div class="section">
        <div class="bar-row">
          <div class="label" style="margin:0">${esc(labels.context)}</div>
          <div class="bar-val ${tone}">${pct === null ? 'n/a' : `${Math.round(pct)}%`}</div>
        </div>
        <div class="track"><div class="fill"></div></div>
        <div class="token" style="margin-top:5px">${esc(tokenText)}</div>
      </div>`
          : ''
      }

      ${
        toolChips || toolsDone
          ? `<div class="section">
        <div class="label">${esc(labels.tools)}</div>
        <div class="chips">${toolChips || `<span class="line">${esc(toolsDone || '—')}</span>`}</div>
        ${toolsDone && toolChips ? `<div class="line" style="margin-top:6px">${esc(toolsDone)}</div>` : ''}
      </div>`
          : ''
      }

      ${
        agents
          ? `<div class="section">
        <div class="label">Agents</div>
        <div class="line"><strong>${esc(agents)}</strong></div>
      </div>`
          : ''
      }

      ${
        todoActive || todos.length
          ? `<div class="section">
        <div class="label">${esc(labels.plan || 'Plan')} · ${todoDone}/${todos.length || 0}</div>
        <div class="line">${todoActive ? `<strong>${esc(todoActive.step)}</strong>` : '<span class="empty">No active step</span>'}</div>
      </div>`
          : ''
      }

      ${
        mcpChips || skillChips
          ? `<div class="section">
        <div class="label">MCP / Skills</div>
        <div class="chips">${mcpChips}${skillChips}${!mcpChips && !skillChips ? '<span class="empty">—</span>' : ''}</div>
      </div>`
          : ''
      }

      <div class="footer">
        <div>${duration ? `${esc(labels.duration)} ${esc(duration)}` : 'codex-hud'}</div>
        <div>${cost !== null ? `${esc(labels.est)} ${esc(formatUsd(cost))}` : status === 'live' ? 'live' : 'idle'}</div>
      </div>
    </div>
  </div>
<script>
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'w')) {
    try { window.webkit.messageHandlers.hud.postMessage('close'); } catch (_) {}
  }
});
</script>
</body>
</html>`;
}

export function renderFloatHtmlFromParts(
  snapshot: SessionSnapshot,
  git: GitStatus | null,
  config: HudConfig,
  discovered: boolean,
  memoryMb: number | null = null,
): string {
  return renderFloatHtml({ snapshot, git, config, discovered, memoryMb });
}
