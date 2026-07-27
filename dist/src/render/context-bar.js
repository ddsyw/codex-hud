import { paint } from './colors.js';
import { contextPercent, formatTokens } from './format.js';
export function renderContextBar(snapshot, config, color, contextLabel = 'Context') {
    const { display, thresholds } = config;
    if (!display.showContextBar && !display.showTokens && !display.showTokenBreakdown)
        return null;
    const pct = contextPercent(snapshot.totalTokens, snapshot.contextWindow);
    const parts = [];
    if (display.showContextBar && pct !== null) {
        const filled = Math.round(pct / 10);
        const empty = 10 - filled;
        const bar = `${'█'.repeat(filled)}${'░'.repeat(empty)}`;
        let barColor = 'green';
        if (pct >= thresholds.contextCritical)
            barColor = 'red';
        else if (pct >= thresholds.contextWarning)
            barColor = 'yellow';
        parts.push(`${contextLabel} ${paint(bar, barColor, color)} ${Math.round(pct)}%`);
    }
    else if (display.showContextBar && pct === null) {
        parts.push(`${contextLabel} ${paint('??????????', 'dim', color)} n/a`);
    }
    if (display.showTokens && (snapshot.totalTokens !== undefined || snapshot.contextWindow !== undefined)) {
        parts.push(`${formatTokens(snapshot.totalTokens)}/${formatTokens(snapshot.contextWindow)}`);
    }
    if (display.showTokenBreakdown) {
        const bits = [];
        if (snapshot.inputTokens !== undefined)
            bits.push(`in ${formatTokens(snapshot.inputTokens)}`);
        if (snapshot.cachedInputTokens !== undefined) {
            bits.push(`cache ${formatTokens(snapshot.cachedInputTokens)}`);
        }
        if (snapshot.outputTokens !== undefined)
            bits.push(`out ${formatTokens(snapshot.outputTokens)}`);
        if (bits.length)
            parts.push(bits.join(' · '));
    }
    if (parts.length === 0)
        return null;
    return parts.join('  ');
}
//# sourceMappingURL=context-bar.js.map