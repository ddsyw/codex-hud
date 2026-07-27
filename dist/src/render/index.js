import { getLabels } from '../i18n/labels.js';
import { renderContextBar } from './context-bar.js';
import { renderIdentityLine } from './identity-line.js';
import { truncateToWidth, contextPercent, formatTokens } from './format.js';
import { renderTodosCompact, renderTodosLine } from './todos-line.js';
import { renderToolsCompact, renderToolsLine } from './tools-line.js';
import { renderAgentsCompact, renderAgentsLine } from './agents-line.js';
import { paint } from './colors.js';
export function renderHud(ctx) {
    const { snapshot, git, config, color, width } = ctx;
    const labels = getLabels(config.language);
    if (!snapshot.sessionId && !snapshot.model && snapshot.tools.length === 0) {
        return paint(labels.waiting, 'dim', color);
    }
    if (config.lineLayout === 'compact') {
        return renderCompact(ctx);
    }
    const lines = [];
    const identity = renderIdentityLine(snapshot, git, config, color);
    if (identity)
        lines.push(identity);
    const context = renderContextBar(snapshot, config, color, labels.context);
    if (context)
        lines.push(context);
    if (config.display.showTools) {
        const tools = renderToolsLine(snapshot.tools, color, labels.more);
        if (tools)
            lines.push(tools);
    }
    if (config.display.showAgents) {
        const agents = renderAgentsLine(snapshot.agents ?? [], color);
        if (agents)
            lines.push(agents);
    }
    if (config.display.showTodos) {
        const todos = renderTodosLine(snapshot.todos, color, labels);
        if (todos)
            lines.push(todos);
    }
    if (lines.length === 0) {
        lines.push(paint(labels.noFields, 'dim', color));
    }
    return lines.map((line) => truncateToWidth(line, width)).join('\n');
}
function renderCompact(ctx) {
    const { snapshot, git, config, color, width } = ctx;
    const labels = getLabels(config.language);
    const parts = [];
    if (config.display.showModel) {
        const model = snapshot.model ?? 'codex';
        const effort = snapshot.reasoningEffort ? ` ${snapshot.reasoningEffort}` : '';
        parts.push(`${model}${effort}`);
    }
    if (config.display.showProject && snapshot.cwd) {
        const segs = snapshot.cwd.split(/[\\/]/).filter(Boolean);
        parts.push(segs[segs.length - 1] ?? snapshot.cwd);
    }
    if (config.display.showGit && git) {
        parts.push(`${git.branch}${config.display.showDirty && git.dirty ? '*' : ''}`);
    }
    if (config.display.showContextBar || config.display.showTokens) {
        const pct = contextPercent(snapshot.totalTokens, snapshot.contextWindow);
        if (pct !== null)
            parts.push(`Ctx ${Math.round(pct)}%`);
        else if (snapshot.totalTokens !== undefined) {
            parts.push(`Tok ${formatTokens(snapshot.totalTokens)}`);
        }
    }
    if (config.display.showTools) {
        const tools = renderToolsCompact(snapshot.tools, labels);
        if (tools)
            parts.push(tools);
    }
    if (config.display.showAgents) {
        const agents = renderAgentsCompact(snapshot.agents ?? []);
        if (agents)
            parts.push(agents);
    }
    if (config.display.showTodos) {
        const todos = renderTodosCompact(snapshot.todos, labels);
        if (todos)
            parts.push(todos);
    }
    const joined = parts.join(paint(' │ ', 'dim', color));
    return truncateToWidth(joined || paint('codex-hud', 'dim', color), width);
}
export { renderContextBar } from './context-bar.js';
export { renderIdentityLine } from './identity-line.js';
export { renderToolsLine } from './tools-line.js';
export { renderTodosLine } from './todos-line.js';
export { renderAgentsLine } from './agents-line.js';
//# sourceMappingURL=index.js.map