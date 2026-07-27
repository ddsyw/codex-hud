import type { ToolEntry } from '../types.js';
import { paint } from './colors.js';

const MAX_SEGMENTS = 5;

function toolLabel(tool: ToolEntry): string {
  const summary = tool.summary ? `: ${tool.summary}` : '';
  return `${tool.name}${summary}`;
}

export function renderToolsLine(tools: ToolEntry[], color: boolean): string | null {
  if (!tools.length) return null;

  const running = tools.filter((t) => t.status === 'running');
  const finished = tools.filter((t) => t.status !== 'running');

  const segments: string[] = [];

  for (const tool of running.slice(-3)) {
    segments.push(paint(`◐ ${toolLabel(tool)}`, 'yellow', color));
  }

  const counts = new Map<string, { done: number; error: number }>();
  for (const tool of finished) {
    const key = tool.name;
    const cur = counts.get(key) ?? { done: 0, error: 0 };
    if (tool.status === 'error') cur.error += 1;
    else cur.done += 1;
    counts.set(key, cur);
  }

  const collapsed = [...counts.entries()]
    .map(([name, c]) => ({ name, ...c, total: c.done + c.error }))
    .sort((a, b) => b.total - a.total);

  for (const item of collapsed) {
    if (segments.length >= MAX_SEGMENTS) break;
    if (item.error > 0 && item.done === 0) {
      segments.push(paint(`✗ ${item.name} ×${item.error}`, 'red', color));
    } else if (item.error > 0) {
      segments.push(paint(`✓ ${item.name} ×${item.done}`, 'green', color));
      if (segments.length < MAX_SEGMENTS) {
        segments.push(paint(`✗ ${item.name} ×${item.error}`, 'red', color));
      }
    } else {
      segments.push(paint(`✓ ${item.name} ×${item.done}`, 'green', color));
    }
  }

  const overflow = Math.max(0, running.length + collapsed.length - segments.length);
  if (overflow > 0) segments.push(paint(`+${overflow} more`, 'dim', color));

  if (segments.length === 0) return null;
  return segments.join(paint(' | ', 'dim', color));
}

export function renderToolsCompact(tools: ToolEntry[]): string | null {
  if (!tools.length) return null;
  const running = tools.filter((t) => t.status === 'running').length;
  const done = tools.filter((t) => t.status === 'done').length;
  const error = tools.filter((t) => t.status === 'error').length;
  const bits = [`${running} run`, `${done} done`];
  if (error) bits.push(`${error} err`);
  return `Tools ${bits.join(' / ')}`;
}
