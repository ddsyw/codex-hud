import * as fs from 'node:fs';
const MAX_TOOL_HISTORY = 40;
const SUMMARY_MAX = 48;
function asRecord(value) {
    return typeof value === 'object' && value !== null ? value : null;
}
function asString(value) {
    return typeof value === 'string' && value.trim() ? value : undefined;
}
function asNumber(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
function truncate(text, max = SUMMARY_MAX) {
    const cleaned = text.replace(/\s+/g, ' ').trim();
    if (cleaned.length <= max)
        return cleaned;
    return `${cleaned.slice(0, Math.max(0, max - 1))}…`;
}
function summarizeTool(name, argsRaw) {
    let args = null;
    if (typeof argsRaw === 'string') {
        try {
            args = asRecord(JSON.parse(argsRaw));
        }
        catch {
            return truncate(argsRaw);
        }
    }
    else {
        args = asRecord(argsRaw);
    }
    if (!args)
        return undefined;
    if (name === 'exec_command' || name === 'shell') {
        const cmd = asString(args.cmd) ?? asString(args.command);
        if (cmd)
            return truncate(cmd);
    }
    if (name === 'apply_patch' || name === 'edit') {
        const path = asString(args.path) ?? asString(args.file);
        if (path)
            return truncate(path);
    }
    if (name === 'update_plan') {
        return 'plan';
    }
    if (name.startsWith('multi_agent')) {
        return truncate(name.replace(/^multi_agent_v1__/, ''));
    }
    for (const key of ['path', 'uri', 'target', 'query', 'pattern']) {
        const v = asString(args[key]);
        if (v)
            return truncate(v);
    }
    return undefined;
}
function parseTodosFromUpdatePlan(argsRaw) {
    let args = null;
    if (typeof argsRaw === 'string') {
        try {
            args = asRecord(JSON.parse(argsRaw));
        }
        catch {
            return null;
        }
    }
    else {
        args = asRecord(argsRaw);
    }
    if (!args || !Array.isArray(args.plan))
        return null;
    const todos = [];
    for (const item of args.plan) {
        const rec = asRecord(item);
        if (!rec)
            continue;
        const step = asString(rec.step);
        const status = asString(rec.status);
        if (!step)
            continue;
        if (status !== 'pending' && status !== 'in_progress' && status !== 'completed')
            continue;
        todos.push({ step, status });
    }
    return todos.length > 0 ? todos : null;
}
function outputLooksError(output) {
    if (typeof output !== 'string')
        return false;
    return /exit(?:ed)? with code (?!0)\d+/i.test(output) || /\bError\b/.test(output.slice(0, 200));
}
function toolNameOf(payload) {
    const name = asString(payload.name) ?? 'tool';
    const ns = asString(payload.namespace);
    if (ns && !name.includes('__'))
        return `${ns}__${name}`;
    return name;
}
function isSpawnAgent(name) {
    return name === 'spawn_agent' || name.endsWith('__spawn_agent') || name === 'multi_agent_v1__spawn_agent';
}
function isCloseAgent(name) {
    return name === 'close_agent' || name.endsWith('__close_agent') || name === 'multi_agent_v1__close_agent';
}
function parseAgentArgs(argsRaw) {
    let args = null;
    if (typeof argsRaw === 'string') {
        try {
            args = asRecord(JSON.parse(argsRaw));
        }
        catch {
            return {};
        }
    }
    else {
        args = asRecord(argsRaw);
    }
    if (!args)
        return {};
    const agentType = asString(args.agent_type) ?? asString(args.agentType) ?? 'agent';
    const message = asString(args.message) ?? '';
    const summary = message ? truncate(message.split(/\n/)[0] ?? message, 40) : undefined;
    const target = asString(args.target) ?? asString(args.id);
    return { agentType, summary, target };
}
function extractAgentIdFromOutput(output) {
    if (typeof output !== 'string')
        return undefined;
    const m = output.match(/\bagent[_ ]?id\b["'\s:]+([a-zA-Z0-9_-]+)/i) ||
        output.match(/\bid\b["'\s:]+([a-zA-Z0-9_-]{6,})/i);
    return m?.[1];
}
export function emptySnapshot(partial = {}) {
    return {
        tools: [],
        agents: [],
        todos: [],
        ...partial,
    };
}
export function applyRolloutLine(snapshot, line) {
    const trimmed = line.trim();
    if (!trimmed)
        return snapshot;
    let event;
    try {
        event = JSON.parse(trimmed);
    }
    catch {
        return snapshot;
    }
    const next = {
        ...snapshot,
        tools: [...snapshot.tools],
        agents: [...(snapshot.agents ?? [])],
        todos: [...snapshot.todos],
    };
    const ts = asString(event.timestamp);
    if (ts)
        next.lastEventAt = ts;
    const type = asString(event.type);
    const payload = asRecord(event.payload) ?? {};
    if (type === 'session_meta') {
        next.sessionId = asString(payload.session_id) ?? asString(payload.id) ?? next.sessionId;
        next.cwd = asString(payload.cwd) ?? next.cwd;
        next.cliVersion = asString(payload.cli_version) ?? next.cliVersion;
        return next;
    }
    if (type === 'turn_context') {
        next.cwd = asString(payload.cwd) ?? next.cwd;
        next.model = asString(payload.model) ?? next.model;
        next.reasoningEffort =
            asString(payload.effort) ??
                asString(payload.model_reasoning_effort) ??
                asString(payload.reasoning_effort) ??
                next.reasoningEffort;
        return next;
    }
    if (type === 'event_msg') {
        const eventType = asString(payload.type);
        if (eventType === 'token_count') {
            const info = asRecord(payload.info);
            if (info) {
                // Prefer last_token_usage for context bar fill; cumulative totals can exceed the window.
                const last = asRecord(info.last_token_usage);
                const total = asRecord(info.total_token_usage);
                const primary = last ?? total;
                if (primary) {
                    next.totalTokens = asNumber(primary.total_tokens) ?? next.totalTokens;
                    next.inputTokens = asNumber(primary.input_tokens) ?? next.inputTokens;
                    next.outputTokens = asNumber(primary.output_tokens) ?? next.outputTokens;
                    next.cachedInputTokens =
                        asNumber(primary.cached_input_tokens) ?? next.cachedInputTokens;
                }
                next.contextWindow =
                    asNumber(info.model_context_window) ?? next.contextWindow;
            }
            // token_count sometimes carries context window at task_started sibling events
            if (payload.rate_limits && asRecord(payload.rate_limits)) {
                const rl = asRecord(payload.rate_limits);
                next.rateLimits = {
                    limitId: asString(rl.limit_id) ?? null,
                    primary: rl.primary ?? null,
                    secondary: rl.secondary ?? null,
                };
            }
            return next;
        }
        if (eventType === 'task_started') {
            next.contextWindow = asNumber(payload.model_context_window) ?? next.contextWindow;
            return next;
        }
        return next;
    }
    if (type === 'response_item') {
        const itemType = asString(payload.type);
        if (itemType === 'function_call') {
            const name = toolNameOf(payload);
            const callId = asString(payload.call_id) ?? asString(payload.id) ?? `tool-${next.tools.length + 1}`;
            const summary = summarizeTool(name, payload.arguments);
            const entry = {
                id: callId,
                name,
                status: 'running',
                summary,
                startedAt: ts ? Date.parse(ts) : Date.now(),
            };
            const existingIdx = next.tools.findIndex((t) => t.id === callId);
            if (existingIdx >= 0)
                next.tools[existingIdx] = entry;
            else
                next.tools.push(entry);
            if (name === 'update_plan' || name.endsWith('__update_plan')) {
                const todos = parseTodosFromUpdatePlan(payload.arguments);
                if (todos)
                    next.todos = todos;
            }
            if (isSpawnAgent(name)) {
                const parsed = parseAgentArgs(payload.arguments);
                const agent = {
                    id: callId,
                    agentType: parsed.agentType ?? 'agent',
                    status: 'running',
                    summary: parsed.summary,
                    startedAt: ts ? Date.parse(ts) : Date.now(),
                };
                const aidx = next.agents.findIndex((a) => a.id === agent.id);
                if (aidx >= 0)
                    next.agents[aidx] = agent;
                else
                    next.agents.push(agent);
                if (next.agents.length > MAX_TOOL_HISTORY) {
                    next.agents = next.agents.slice(-MAX_TOOL_HISTORY);
                }
            }
            if (isCloseAgent(name)) {
                const parsed = parseAgentArgs(payload.arguments);
                if (parsed.target) {
                    const aidx = next.agents.findIndex((a) => a.id === parsed.target || a.id.includes(parsed.target));
                    if (aidx >= 0) {
                        next.agents[aidx] = {
                            ...next.agents[aidx],
                            status: 'done',
                            endedAt: ts ? Date.parse(ts) : Date.now(),
                        };
                    }
                }
            }
            if (next.tools.length > MAX_TOOL_HISTORY) {
                next.tools = next.tools.slice(-MAX_TOOL_HISTORY);
            }
            return next;
        }
        if (itemType === 'function_call_output') {
            const callId = asString(payload.call_id);
            if (!callId)
                return next;
            const idx = next.tools.findIndex((t) => t.id === callId);
            if (idx >= 0) {
                const status = outputLooksError(payload.output) ? 'error' : 'done';
                next.tools[idx] = {
                    ...next.tools[idx],
                    status,
                    endedAt: ts ? Date.parse(ts) : Date.now(),
                };
                // If this was a spawn_agent call, try to re-key agent id from output.
                const tool = next.tools[idx];
                if (tool && isSpawnAgent(tool.name)) {
                    const agentId = extractAgentIdFromOutput(payload.output) ?? callId;
                    const aidx = next.agents.findIndex((a) => a.id === callId);
                    if (aidx >= 0) {
                        next.agents[aidx] = {
                            ...next.agents[aidx],
                            id: agentId,
                            status: status === 'error' ? 'error' : 'running',
                        };
                    }
                }
            }
            return next;
        }
    }
    return next;
}
export function parseRolloutContent(content, base = {}) {
    let snapshot = emptySnapshot(base);
    for (const line of content.split(/\r?\n/)) {
        snapshot = applyRolloutLine(snapshot, line);
    }
    return snapshot;
}
export function parseRolloutFile(filePath) {
    const content = fs.readFileSync(filePath, 'utf8');
    return parseRolloutContent(content, { rolloutPath: filePath });
}
/** Incremental parser that only consumes newly appended bytes. */
export class RolloutTailer {
    filePath;
    offset = 0;
    pending = '';
    snapshot;
    constructor(filePath, initial) {
        this.filePath = filePath;
        this.snapshot = initial ?? emptySnapshot({ rolloutPath: filePath });
    }
    markFullyRead() {
        try {
            this.offset = fs.statSync(this.filePath).size;
            this.pending = '';
        }
        catch {
            this.offset = 0;
            this.pending = '';
        }
    }
    loadFull() {
        this.snapshot = parseRolloutFile(this.filePath);
        this.markFullyRead();
        return this.snapshot;
    }
    refresh() {
        const stat = fs.statSync(this.filePath);
        if (stat.size < this.offset) {
            // truncated / rotated
            this.offset = 0;
            this.pending = '';
            this.snapshot = emptySnapshot({ rolloutPath: this.filePath });
        }
        if (stat.size === this.offset)
            return this.snapshot;
        const fd = fs.openSync(this.filePath, 'r');
        try {
            const length = stat.size - this.offset;
            const buf = Buffer.alloc(length);
            fs.readSync(fd, buf, 0, length, this.offset);
            this.offset = stat.size;
            this.pending += buf.toString('utf8');
            const parts = this.pending.split(/\r?\n/);
            this.pending = parts.pop() ?? '';
            for (const line of parts) {
                this.snapshot = applyRolloutLine(this.snapshot, line);
            }
        }
        finally {
            fs.closeSync(fd);
        }
        return this.snapshot;
    }
}
//# sourceMappingURL=parse-rollout.js.map