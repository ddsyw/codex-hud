export function formatTokens(n) {
    if (n === undefined || !Number.isFinite(n))
        return '?';
    if (n < 1000)
        return String(Math.round(n));
    if (n < 10000)
        return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`;
    if (n < 1_000_000)
        return `${Math.round(n / 1000)}k`;
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
}
export function contextPercent(totalTokens, contextWindow) {
    if (totalTokens === undefined ||
        contextWindow === undefined ||
        !Number.isFinite(totalTokens) ||
        !Number.isFinite(contextWindow) ||
        contextWindow <= 0) {
        return null;
    }
    return Math.max(0, Math.min(100, (totalTokens / contextWindow) * 100));
}
export function projectLabel(cwd, levels) {
    if (!cwd)
        return undefined;
    if (levels === 'full')
        return cwd;
    const parts = cwd.split(/[\\/]/).filter(Boolean);
    if (parts.length === 0)
        return cwd;
    const n = typeof levels === 'number' ? levels : 1;
    return parts.slice(-n).join('/');
}
export function visibleWidth(text) {
    // strip ANSI
    const plain = text.replace(/\u001b\[[0-9;]*m/g, '');
    return [...plain].length;
}
export function truncateToWidth(text, width) {
    if (width <= 0)
        return '';
    if (visibleWidth(text) <= width)
        return text;
    // naive: strip ANSI for truncation simplicity when overflow
    const plain = text.replace(/\u001b\[[0-9;]*m/g, '');
    if (plain.length <= width)
        return plain;
    if (width === 1)
        return '…';
    return `${plain.slice(0, width - 1)}…`;
}
//# sourceMappingURL=format.js.map