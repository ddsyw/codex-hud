import type { ToolEntry } from '../types.js';
import { paint } from './colors.js';

/** Match claude-hud: toolsMaxVisible default 4, running slice(-2). */
const DEFAULT_MAX_VISIBLE = 4;

function toolLabel(tool: ToolEntry): string {
  const name = tool.displayName ?? tool.name;
  return name;
}

function truncatePath(path: string, maxLen = 20): string {
  const normalized = path.replace(/\\/g, '/');
  if (normalized.length <= maxLen) return normalized;
  const parts = normalized.split('/');
  const filename = parts.pop() || normalized;
  if (filename.length >= maxLen) return `${filename.slice(0, maxLen - 3)}...`;
  return `.../${filename}`;
}

export function renderToolsLine(
  tools: ToolEntry[],
  color: boolean,
  moreLabel = 'more',
  maxVisible = DEFAULT_MAX_VISIBLE,
): string | null {
  if (!tools.length) return null;

  const running = tools.filter((t) => t.status === 'running');
  const finished = tools.filter((t) => t.status === 'done' || t.status === 'error');
  const parts: string[] = [];

  // claude-hud: only last 2 running tools
  for (const tool of running.slice(-2)) {
    const name = paint(toolLabel(tool), 'cyan', color);
    const target = tool.summary ? paint(`: ${truncatePath(tool.summary)}`, 'dim', color) : '';
    parts.push(`${paint('◐', 'yellow', color)} ${name}${target}`);
  }

  const toolCounts = new Map<string, { done: number; error: number }>();
  for (const tool of finished) {
    const key = toolLabel(tool);
    const cur = toolCounts.get(key) ?? { done: 0, error: 0 };
    if (tool.status === 'error') cur.error += 1;
    else cur.done += 1;
    toolCounts.set(key, cur);
  }

  const sorted = [...toolCounts.entries()].sort(
    (a, b) => b[1].done + b[1].error - (a[1].done + a[1].error),
  );
  const visible = maxVisible === 0 ? sorted : sorted.slice(0, maxVisible);

  for (const [name, c] of visible) {
    if (c.done > 0) {
      parts.push(`${paint('✓', 'green', color)} ${name} ${paint(`×${c.done}`, 'dim', color)}`);
    }
    if (c.error > 0) {
      parts.push(`${paint('✗', 'red', color)} ${name} ${paint(`×${c.error}`, 'dim', color)}`);
    }
  }

  const hidden = maxVisible === 0 ? 0 : sorted.length - visible.length;
  if (hidden > 0) parts.push(paint(`+${hidden} ${moreLabel}`, 'dim', color));

  if (!parts.length) return null;
  // claude-hud joins with " | " (spaces around pipe)
  return parts.join(' | ');
}

export function renderToolsCompact(
  tools: ToolEntry[],
  labels: { tools: string; run: string; done: string; err: string } = {
    tools: 'Tools',
    run: 'run',
    done: 'done',
    err: 'err',
  },
): string | null {
  if (!tools.length) return null;
  const running = tools.filter((t) => t.status === 'running').length;
  const done = tools.filter((t) => t.status === 'done').length;
  const error = tools.filter((t) => t.status === 'error').length;
  const bits = [`${running} ${labels.run}`, `${done} ${labels.done}`];
  if (error) bits.push(`${error} ${labels.err}`);
  return `${labels.tools} ${bits.join(' / ')}`;
}
