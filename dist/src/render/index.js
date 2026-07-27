import { renderContextBar } from './context-bar.js';
import { renderIdentityLine } from './identity-line.js';
import { truncateToWidth } from './format.js';
import { renderTodosCompact, renderTodosLine } from './todos-line.js';
import { renderToolsCompact, renderToolsLine } from './tools-line.js';
import { paint } from './colors.js';
import { contextPercent, formatTokens } from './format.js';
export function renderHud(ctx) {
    const { snapshot, git, config, color, width } = ctx;
    if (!snapshot.sessionId && !snapshot.model && snapshot.tools.length === 0) {
        return paint('codex-hud: waiting for an active Codex session…', 'dim', color);
    }
    if (config.lineLayout === 'compact') {
        return renderCompact(ctx);
    }
    const lines = [];
    const identity = renderIdentityLine(snapshot, git, config, color);
    if (identity)
        lines.push(identity);
    const context = renderContextBar(snapshot, config, color);
    if (context)
        lines.push(context);
    if (config.display.showTools) {
        const tools = renderToolsLine(snapshot.tools, color);
        if (tools)
            lines.push(tools);
    }
    if (config.display.showTodos) {
        const todos = renderTodosLine(snapshot.todos, color);
        if (todos)
            lines.push(todos);
    }
    if (lines.length === 0) {
        lines.push(paint('codex-hud: session found, no display fields enabled', 'dim', color));
    }
    return lines.map((line) => truncateToWidth(line, width)).join('\n');
}
function renderCompact(ctx) {
    const { snapshot, git, config, color, width } = ctx;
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
        const tools = renderToolsCompact(snapshot.tools);
        if (tools)
            parts.push(tools);
    }
    if (config.display.showTodos) {
        const todos = renderTodosCompact(snapshot.todos);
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
//# sourceMappingURL=index.js.map