import { getLabels } from '../i18n/labels.js';
import { renderContextBar } from './context-bar.js';
import { renderIdentityLine } from './identity-line.js';
import { truncateToWidth, contextPercent, formatTokens } from './format.js';
import { renderTodosCompact, renderTodosLine } from './todos-line.js';
import { renderToolsCompact, renderToolsLine } from './tools-line.js';
import { renderAgentsCompact, renderAgentsLine } from './agents-line.js';
import { renderUsageLine } from './usage-line.js';
import { renderCompactionsLine, renderCostLine, renderEnvironmentLine, renderMcpLine, renderMemoryLine, renderPromptCacheLine, renderSessionTimeLine, renderSkillsLine, renderTokensLine, } from './extra-lines.js';
import { paint } from './colors.js';
function renderElement(element, ctx) {
    const { snapshot, git, config, color } = ctx;
    const labels = getLabels(config.language);
    const now = ctx.now ?? Date.now();
    switch (element) {
        case 'project':
            return renderIdentityLine(snapshot, git, config, color);
        case 'context':
            return config.display.showContextBar || config.display.showTokens || config.display.showTokenBreakdown
                ? renderContextBar(snapshot, config, color, labels.context)
                : null;
        case 'usage':
            return renderUsageLine(snapshot.rateLimits, config, color, labels, now);
        case 'tokens':
            return config.display.showTokens ? renderTokensLine(snapshot, color, labels) : null;
        case 'promptCache':
            return renderPromptCacheLine(snapshot, config, color, labels, now);
        case 'memory':
            return config.display.showMemory ? renderMemoryLine(ctx.memoryMb, color, labels) : null;
        case 'environment':
            return config.display.showEnvironment
                ? renderEnvironmentLine(snapshot, color, labels)
                : null;
        case 'tools':
            return config.display.showTools
                ? renderToolsLine(snapshot.tools, color, labels.more)
                : null;
        case 'skills':
            return config.display.showSkills
                ? renderSkillsLine(snapshot.skills ?? [], color, labels)
                : null;
        case 'mcp':
            return config.display.showMcp
                ? renderMcpLine(snapshot.mcpServers ?? [], color, labels)
                : null;
        case 'agents':
            return config.display.showAgents
                ? renderAgentsLine(snapshot.agents ?? [], color, now)
                : null;
        case 'todos':
            return config.display.showTodos
                ? renderTodosLine(snapshot.todos, color, labels)
                : null;
        case 'sessionTime':
            return config.display.showDuration
                ? renderSessionTimeLine(snapshot, color, labels, now)
                : null;
        case 'cost':
            return config.display.showCost ? renderCostLine(snapshot, color, labels) : null;
        default:
            return null;
    }
}
function mergeLines(order, rendered, mergeGroups, color) {
    const used = new Set();
    const lines = [];
    const groupOf = new Map();
    for (const group of mergeGroups) {
        for (const el of group)
            groupOf.set(el, group);
    }
    for (const el of order) {
        if (used.has(el))
            continue;
        const group = groupOf.get(el);
        if (group) {
            const parts = group
                .filter((g) => order.includes(g))
                .map((g) => {
                used.add(g);
                return rendered.get(g);
            })
                .filter((x) => Boolean(x));
            if (parts.length)
                lines.push(parts.join(paint(' │ ', 'dim', color)));
            continue;
        }
        used.add(el);
        const text = rendered.get(el);
        if (text)
            lines.push(text);
    }
    // Optional compaction line if enabled via display and count present
    return lines;
}
export function renderHud(ctx) {
    const { snapshot, config, color, width } = ctx;
    const labels = getLabels(config.language);
    if (!snapshot.sessionId &&
        !snapshot.model &&
        snapshot.tools.length === 0 &&
        !(snapshot.agents?.length)) {
        return paint(labels.waiting, 'dim', color);
    }
    if (config.lineLayout === 'compact') {
        return renderCompact(ctx);
    }
    const order = config.elementOrder?.length
        ? [...config.elementOrder]
        : ['project', 'context', 'usage', 'tools', 'agents', 'todos'];
    const rendered = new Map();
    for (const el of order) {
        const text = renderElement(el, ctx);
        if (text)
            rendered.set(el, text);
    }
    // Always allow compaction notice if enabled, appended after ordered lines.
    const lines = mergeLines(order, rendered, config.mergeGroups ?? [], color);
    if (config.display.showCompactions) {
        const c = renderCompactionsLine(snapshot, color, labels);
        if (c)
            lines.push(c);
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
        const effort = config.display.showEffort && snapshot.reasoningEffort ? ` ${snapshot.reasoningEffort}` : '';
        parts.push(`${model}${effort}`);
    }
    if (config.display.showProject && snapshot.cwd) {
        const segs = snapshot.cwd.split(/[\\/]/).filter(Boolean);
        parts.push(segs[segs.length - 1] ?? snapshot.cwd);
    }
    if (config.gitStatus.enabled && git) {
        parts.push(`${git.branch}${config.gitStatus.showDirty && git.dirty ? '*' : ''}`);
    }
    if (config.display.showContextBar || config.display.showTokens) {
        const pct = contextPercent(snapshot.totalTokens, snapshot.contextWindow);
        if (pct !== null)
            parts.push(`Ctx ${Math.round(pct)}%`);
        else if (snapshot.totalTokens !== undefined) {
            parts.push(`Tok ${formatTokens(snapshot.totalTokens)}`);
        }
    }
    if (config.display.showUsage && snapshot.rateLimits?.primary?.usedPercent !== undefined) {
        parts.push(`Use ${Math.round(snapshot.rateLimits.primary.usedPercent)}%`);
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
export { renderUsageLine } from './usage-line.js';
//# sourceMappingURL=index.js.map