import { paint } from './colors.js';
import { formatDuration } from './time.js';
export function renderAgentsLine(agents, color, now = Date.now()) {
    if (!agents.length)
        return null;
    const running = agents.filter((a) => a.status === 'running');
    const finished = agents.filter((a) => a.status !== 'running');
    const segments = [];
    for (const agent of running.slice(-3)) {
        const elapsed = agent.startedAt ? formatDuration(now - agent.startedAt) : '';
        const base = agent.summary ? `${agent.agentType}: ${agent.summary}` : agent.agentType;
        const label = elapsed ? `${base} (${elapsed})` : base;
        segments.push(paint(`◐ ${label}`, 'yellow', color));
    }
    if (finished.length && segments.length < 4) {
        const done = finished.filter((a) => a.status === 'done').length;
        const err = finished.filter((a) => a.status === 'error').length;
        if (done)
            segments.push(paint(`✓ agents ×${done}`, 'green', color));
        if (err)
            segments.push(paint(`✗ agents ×${err}`, 'red', color));
    }
    if (!segments.length)
        return null;
    return segments.join(paint(' | ', 'dim', color));
}
export function renderAgentsCompact(agents) {
    if (!agents.length)
        return null;
    const running = agents.filter((a) => a.status === 'running').length;
    const done = agents.filter((a) => a.status === 'done').length;
    return `Agents ${running} run / ${done} done`;
}
//# sourceMappingURL=agents-line.js.map