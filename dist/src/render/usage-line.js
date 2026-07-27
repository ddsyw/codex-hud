import { paint } from './colors.js';
import { formatReset } from './time.js';
function bar(percent, colorEnabled, warning = 60, critical = 80) {
    const filled = Math.round(Math.max(0, Math.min(100, percent)) / 10);
    const empty = 10 - filled;
    const raw = `${'█'.repeat(filled)}${'░'.repeat(empty)}`;
    let color = 'cyan';
    if (percent >= critical)
        color = 'red';
    else if (percent >= warning)
        color = 'yellow';
    return paint(raw, color, colorEnabled);
}
function windowLabel(minutes) {
    if (!minutes)
        return '';
    if (minutes === 300)
        return '5h';
    if (minutes === 10080)
        return '7d';
    if (minutes % 1440 === 0)
        return `${minutes / 1440}d`;
    if (minutes % 60 === 0)
        return `${minutes / 60}h`;
    return `${minutes}m`;
}
/**
 * claude-hud style:
 *   Usage ████░░░░░░ 25% (resets in 3h)
 *   or compact: 5h: 25% (1h 30m)
 */
export function renderUsageLine(rateLimits, config, color, labels, now = Date.now()) {
    if (!config.display.showUsage || !rateLimits)
        return null;
    const parts = [];
    const windows = [rateLimits.primary, rateLimits.secondary];
    let index = 0;
    for (const win of windows) {
        index += 1;
        if (!win || win.usedPercent === undefined)
            continue;
        if (win.windowMinutes && win.windowMinutes >= 10080) {
            if (win.usedPercent < config.display.sevenDayThreshold)
                continue;
        }
        const used = win.usedPercent;
        const value = config.display.usageValue === 'remaining' ? Math.max(0, 100 - used) : used;
        const wl = windowLabel(win.windowMinutes);
        const reset = formatReset(win.resetsAt, win.windowMinutes, now, config.display.timeFormat, config.display.showResetLabel);
        if (config.display.usageCompact) {
            // 5h: 25% (1h 30m)
            parts.push(`${wl || labels.usage}: ${Math.round(value)}%${reset ? ` (${reset})` : ''}`);
            continue;
        }
        // First window uses "Usage" label like claude-hud; subsequent use 5h/7d
        const labelText = index === 1 && (!wl || wl === '5h') ? labels.usage : wl || labels.usage;
        const resetSuffix = reset
            ? config.display.showResetLabel
                ? ` (${reset})`
                : ` (${reset})`
            : '';
        parts.push(`${labelText} ${bar(used, color)} ${Math.round(value)}%${resetSuffix}`);
    }
    if (!parts.length)
        return null;
    return parts.join(paint(' | ', 'dim', color));
}
//# sourceMappingURL=usage-line.js.map