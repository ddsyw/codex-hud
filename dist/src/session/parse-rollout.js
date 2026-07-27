import * as fs from 'node:fs';
const MAX_TOOL_HISTORY = 20;
const MAX_AGENT_HISTORY = 10;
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
const TOOL_DISPLAY = {
    exec_command: 'Shell',
    apply_patch: 'Edit',
    update_plan: 'Plan',
    spawn_agent: 'Agent',
    wait_agent: 'WaitAgent',
    close_agent: 'CloseAgent',
    send_input: 'Send',
    view_image: 'Image',
    write_stdin: 'Stdin',
    request_user_input: 'Ask',
};
export function displayToolName(name) {
    const bare = name.includes('__') ? name.split('__').slice(1).join('__') : name;
    if (TOOL_DISPLAY[bare])
        return TOOL_DISPLAY[bare];
    if (bare.startsWith('mcp__') || name.includes('mcp__'))
        return 'MCP';
    if (bare.includes('skill'))
        return 'Skill';
    return bare;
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
    const bare = name.includes('__') ? name.split('__').slice(-1)[0] : name;
    if (bare === 'exec_command' || bare === 'shell') {
        const cmd = asString(args.cmd) ?? asString(args.command);
        if (cmd)
            return truncate(cmd);
    }
    if (bare === 'apply_patch' || bare === 'edit') {
        const path = asString(args.path) ?? asString(args.file);
        if (path)
            return truncate(path);
    }
    if (bare === 'update_plan')
        return 'plan';
    if (bare === 'spawn_agent') {
        const t = asString(args.agent_type) ?? asString(args.agentType);
        return t ? truncate(t) : undefined;
    }
    for (const key of ['path', 'uri', 'target', 'query', 'pattern', 'name']) {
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
    return name === 'spawn_agent' || name.endsWith('__spawn_agent');
}
function isCloseAgent(name) {
    return name === 'close_agent' || name.endsWith('__close_agent');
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
function parseRateWindow(raw) {
    const rec = asRecord(raw);
    if (!rec)
        return null;
    return {
        usedPercent: asNumber(rec.used_percent),
        windowMinutes: asNumber(rec.window_minutes),
        resetsAt: asNumber(rec.resets_at) ?? (rec.resets_at === null ? null : undefined),
    };
}
function parseRateLimits(raw) {
    const rec = asRecord(raw);
    if (!rec)
        return null;
    return {
        limitId: asString(rec.limit_id) ?? null,
        primary: parseRateWindow(rec.primary),
        secondary: parseRateWindow(rec.secondary),
        planType: asString(rec.plan_type) ?? null,
    };
}
function trackSkillOrMcp(snapshot, name) {
    // mcp__server__tool or mcp.server.tool style
    const mcp = name.match(/^mcp__([^_]+)__/i) || name.match(/^mcp\.([^.]+)\./i);
    if (mcp?.[1]) {
        if (!snapshot.mcpServers.includes(mcp[1]))
            snapshot.mcpServers.push(mcp[1]);
        return;
    }
    if (name.includes('skill') || name.startsWith('skills.') || name.includes('__skill')) {
        const skill = name.replace(/^.*skill[_./-]?/i, '') || name;
        if (skill && !snapshot.skills.includes(skill))
            snapshot.skills.push(truncate(skill, 32));
    }
}
export function emptySnapshot(partial = {}) {
    return {
        tools: [],
        agents: [],
        todos: [],
        skills: [],
        mcpServers: [],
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
        skills: [...(snapshot.skills ?? [])],
        mcpServers: [...(snapshot.mcpServers ?? [])],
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
        next.provider = asString(payload.model_provider) ?? next.provider;
        next.sessionStartedAt = asString(payload.timestamp) ?? ts ?? next.sessionStartedAt;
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
        next.approvalPolicy = asString(payload.approval_policy) ?? next.approvalPolicy;
        const sandbox = asRecord(payload.sandbox_policy);
        if (sandbox)
            next.sandboxType = asString(sandbox.type) ?? next.sandboxType;
        return next;
    }
    if (type === 'event_msg') {
        const eventType = asString(payload.type);
        if (eventType === 'token_count') {
            const info = asRecord(payload.info);
            if (info) {
                const last = asRecord(info.last_token_usage);
                const total = asRecord(info.total_token_usage);
                if (last) {
                    next.totalTokens = asNumber(last.total_tokens) ?? next.totalTokens;
                    next.inputTokens = asNumber(last.input_tokens) ?? next.inputTokens;
                    next.outputTokens = asNumber(last.output_tokens) ?? next.outputTokens;
                    next.cachedInputTokens = asNumber(last.cached_input_tokens) ?? next.cachedInputTokens;
                    next.reasoningTokens = asNumber(last.reasoning_output_tokens) ?? next.reasoningTokens;
                }
                if (total) {
                    next.sessionInputTokens = asNumber(total.input_tokens) ?? next.sessionInputTokens;
                    next.sessionOutputTokens = asNumber(total.output_tokens) ?? next.sessionOutputTokens;
                    next.sessionTotalTokens = asNumber(total.total_tokens) ?? next.sessionTotalTokens;
                    if (!last) {
                        next.totalTokens = asNumber(total.total_tokens) ?? next.totalTokens;
                        next.inputTokens = asNumber(total.input_tokens) ?? next.inputTokens;
                        next.outputTokens = asNumber(total.output_tokens) ?? next.outputTokens;
                        next.cachedInputTokens = asNumber(total.cached_input_tokens) ?? next.cachedInputTokens;
                    }
                }
                next.contextWindow = asNumber(info.model_context_window) ?? next.contextWindow;
            }
            if (payload.rate_limits)
                next.rateLimits = parseRateLimits(payload.rate_limits);
            return next;
        }
        if (eventType === 'task_started') {
            next.contextWindow = asNumber(payload.model_context_window) ?? next.contextWindow;
            return next;
        }
        if (eventType === 'agent_message' || eventType === 'agent_reasoning') {
            if (ts)
                next.lastAssistantAt = ts;
            return next;
        }
        if (eventType === 'context_compacted') {
            next.compactionCount = (next.compactionCount ?? 0) + 1;
            return next;
        }
        if (eventType === 'mcp_tool_call_end') {
            const server = asString(payload.server) ?? asString(payload.server_name);
            if (server && !next.mcpServers.includes(server))
                next.mcpServers.push(server);
            return next;
        }
        return next;
    }
    if (type === 'compacted' || type === 'context_compacted') {
        next.compactionCount = (next.compactionCount ?? 0) + 1;
        return next;
    }
    if (type === 'response_item') {
        const itemType = asString(payload.type);
        if (itemType === 'message') {
            const role = asString(payload.role);
            if (role === 'assistant' && ts)
                next.lastAssistantAt = ts;
            return next;
        }
        if (itemType === 'function_call' || itemType === 'custom_tool_call') {
            const name = toolNameOf(payload);
            const callId = asString(payload.call_id) ?? asString(payload.id) ?? `tool-${next.tools.length + 1}`;
            const summary = summarizeTool(name, payload.arguments ?? payload.input);
            const entry = {
                id: callId,
                name,
                displayName: displayToolName(name),
                status: 'running',
                summary,
                startedAt: ts ? Date.parse(ts) : Date.now(),
            };
            const existingIdx = next.tools.findIndex((t) => t.id === callId);
            if (existingIdx >= 0)
                next.tools[existingIdx] = entry;
            else
                next.tools.push(entry);
            trackSkillOrMcp(next, name);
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
                if (next.agents.length > MAX_AGENT_HISTORY)
                    next.agents = next.agents.slice(-MAX_AGENT_HISTORY);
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
            if (next.tools.length > MAX_TOOL_HISTORY)
                next.tools = next.tools.slice(-MAX_TOOL_HISTORY);
            return next;
        }
        if (itemType === 'function_call_output' || itemType === 'custom_tool_call_output') {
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