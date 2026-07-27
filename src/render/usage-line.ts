import type { HudConfig, RateLimitInfo } from '../types.js';
import type { Labels } from '../i18n/labels.js';
import { paint } from './colors.js';
import { formatReset } from './time.js';

function bar(percent: number, colorEnabled: boolean, warning: number, critical: number): string {
  const filled = Math.round(Math.max(0, Math.min(100, percent)) / 10);
  const empty = 10 - filled;
  const raw = `${'█'.repeat(filled)}${'░'.repeat(empty)}`;
  let color: 'green' | 'yellow' | 'red' = 'green';
  if (percent >= critical) color = 'red';
  else if (percent >= warning) color = 'yellow';
  return paint(raw, color, colorEnabled);
}

function windowLabel(minutes?: number): string {
  if (!minutes) return '';
  if (minutes === 300) return '5h';
  if (minutes === 10080) return '7d';
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
}

export function renderUsageLine(
  rateLimits: RateLimitInfo | null | undefined,
  config: HudConfig,
  color: boolean,
  labels: Labels,
  now = Date.now(),
): string | null {
  if (!config.display.showUsage || !rateLimits) return null;
  const parts: string[] = [];
  const windows = [
    { key: 'primary', win: rateLimits.primary },
    { key: 'secondary', win: rateLimits.secondary },
  ] as const;

  for (const { win } of windows) {
    if (!win || win.usedPercent === undefined) continue;
    // hide 7d unless above threshold (claude-hud behavior)
    if (win.windowMinutes && win.windowMinutes >= 10080) {
      if (win.usedPercent < config.display.sevenDayThreshold) continue;
    }
    const used = win.usedPercent;
    const value =
      config.display.usageValue === 'remaining' ? Math.max(0, 100 - used) : used;
    const valueLabel =
      config.display.usageValue === 'remaining' ? labels.remaining : labels.used;
    const reset = formatReset(
      win.resetsAt,
      win.windowMinutes,
      now,
      config.display.timeFormat,
      config.display.showResetLabel,
    );
    const wl = windowLabel(win.windowMinutes);
    if (config.display.usageCompact) {
      parts.push(`${wl || labels.usage}: ${Math.round(value)}%${reset ? ` (${reset})` : ''}`);
    } else {
      parts.push(
        `${wl || labels.usage} ${bar(used, color, 60, 80)} ${Math.round(value)}% ${valueLabel}${
          reset ? ` (${reset})` : ''
        }`,
      );
    }
  }

  if (!parts.length) return null;
  return parts.join(paint(' | ', 'dim', color));
}
