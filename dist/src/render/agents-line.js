import { paint } from './colors.js';
import { formatDuration } from './time.js';
/**
 * claude-hud style:
 *   ◐ explore [haiku]: Finding auth code (2m 15s)
 */
export function renderAgentsLine(agents, color, now = Date.now()) {
    if (!agents.length)
        return null;
    const running = agents.filter((a) => a.status === 'running');
    const finished = agents.filter((a) => a.status !== 'running');
    const parts = [];
    for (const agent of running.slice(-2)) {
        const elapsed = agent.startedAt ? formatDuration(now - agent.startedAt) : '';
        const type = paint(agent.agentType, 'cyan', color);
        const summary = agent.summary ? paint(`: ${agent.summary}`, 'dim', color) : '';
        const time = elapsed ? paint(` (${elapsed})`, 'dim', color) : '';
        parts.push(`${paint('◐', 'yellow', color)} ${type}${summary}${time}`);
    }
    if (finished.length && parts.length < 4) {
        const done = finished.filter((a) => a.status === 'done').length;
        const err = finished.filter((a) => a.status === 'error').length;
        if (done)
            parts.push(`${paint('✓', 'green', color)} agents ${paint(`×${done}`, 'dim', color)}`);
        if (err)
            parts.push(`${paint('✗', 'red', color)} agents ${paint(`×${err}`, 'dim', color)}`);
    }
    if (!parts.length)
        return null;
    return parts.join(' | ');
}
export function renderAgentsCompact(agents) {
    if (!agents.length)
        return null;
    const running = agents.filter((a) => a.status === 'running').length;
    const done = agents.filter((a) => a.status === 'done').length;
    return `Agents ${running} run / ${done} done`;
}
//# sourceMappingURL=agents-line.js.map