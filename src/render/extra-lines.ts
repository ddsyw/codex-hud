import type { HudConfig, SessionSnapshot } from '../types.js';
import type { Labels } from '../i18n/labels.js';
import { estimateCostUsd, formatUsd } from '../cost.js';
import { paint } from './colors.js';
import { formatDuration } from './time.js';
import { formatTokens } from './format.js';

export function renderSkillsLine(
  skills: string[],
  color: boolean,
  labels: Labels,
): string | null {
  if (!skills.length) return null;
  const shown = skills.slice(0, 4).join(', ');
  const more = skills.length > 4 ? ` +${skills.length - 4}` : '';
  return paint(`${labels.skills} ${shown}${more}`, 'cyan', color);
}

export function renderMcpLine(
  servers: string[],
  color: boolean,
  labels: Labels,
): string | null {
  if (!servers.length) return null;
  return paint(`${labels.mcp} ${servers.join(', ')}`, 'magenta', color);
}

export function renderMemoryLine(
  memoryMb: number | null | undefined,
  color: boolean,
  labels: Labels,
): string | null {
  if (memoryMb === null || memoryMb === undefined) return null;
  return paint(`${labels.memory} ${memoryMb}MB`, 'dim', color);
}

export function renderPromptCacheLine(
  snapshot: SessionSnapshot,
  config: HudConfig,
  color: boolean,
  labels: Labels,
  now = Date.now(),
): string | null {
  if (!config.display.showPromptCache) return null;
  // Approximate Claude-style cache TTL countdown from last assistant response.
  if (!snapshot.lastAssistantAt) {
    if (snapshot.cachedInputTokens && snapshot.inputTokens) {
      const ratio = Math.round((snapshot.cachedInputTokens / Math.max(1, snapshot.inputTokens)) * 100);
      return paint(`${labels.cache} hit ${ratio}%`, 'green', color);
    }
    return null;
  }
  const last = Date.parse(snapshot.lastAssistantAt);
  if (!Number.isFinite(last)) return null;
  const ttlMs = (config.display.promptCacheTtlSeconds || 300) * 1000;
  const remaining = Math.max(0, ttlMs - (now - last));
  if (remaining <= 0) {
    if (snapshot.cachedInputTokens && snapshot.inputTokens) {
      const ratio = Math.round((snapshot.cachedInputTokens / Math.max(1, snapshot.inputTokens)) * 100);
      return paint(`${labels.cache} hit ${ratio}%`, 'green', color);
    }
    return null;
  }
  return paint(`${labels.cache} ${formatDuration(remaining)}`, 'green', color);
}

export function renderEnvironmentLine(
  snapshot: SessionSnapshot,
  color: boolean,
  labels: Labels,
): string | null {
  const bits: string[] = [];
  if (snapshot.sandboxType) bits.push(snapshot.sandboxType);
  if (snapshot.approvalPolicy) bits.push(snapshot.approvalPolicy);
  if (!bits.length) return null;
  return paint(`${labels.env} ${bits.join(' / ')}`, 'dim', color);
}

export function renderSessionTimeLine(
  snapshot: SessionSnapshot,
  color: boolean,
  labels: Labels,
  now = Date.now(),
): string | null {
  if (!snapshot.sessionStartedAt) return null;
  const start = Date.parse(snapshot.sessionStartedAt);
  if (!Number.isFinite(start)) return null;
  return paint(`${labels.duration} ${formatDuration(now - start)}`, 'dim', color);
}

export function renderCostLine(
  snapshot: SessionSnapshot,
  color: boolean,
  labels: Labels,
): string | null {
  const est = estimateCostUsd({
    inputTokens: snapshot.inputTokens,
    cachedInputTokens: snapshot.cachedInputTokens,
    outputTokens: snapshot.outputTokens,
    sessionInputTokens: snapshot.sessionInputTokens,
    sessionOutputTokens: snapshot.sessionOutputTokens,
    contextWindow: snapshot.contextWindow,
  });
  if (est === null) return null;
  return paint(`${labels.est} ${formatUsd(est)}`, 'yellow', color);
}

export function renderTokensLine(
  snapshot: SessionSnapshot,
  color: boolean,
  labels: Labels,
): string | null {
  // Avoid noisy cumulative totals; prefer current context fill already shown on context line.
  if (snapshot.totalTokens === undefined) return null;
  if (snapshot.contextWindow && snapshot.totalTokens > snapshot.contextWindow * 1.5) return null;
  return paint(`${labels.tokens} ${formatTokens(snapshot.totalTokens)}`, 'dim', color);
}

export function renderCompactionsLine(
  snapshot: SessionSnapshot,
  color: boolean,
  labels: Labels,
): string | null {
  if (!snapshot.compactionCount) return null;
  return paint(`${labels.compact} ×${snapshot.compactionCount}`, 'dim', color);
}
