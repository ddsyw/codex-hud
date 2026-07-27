import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultConfig } from '../src/config.js';
import { renderHud } from '../src/render/index.js';
const snapshot = {
    sessionId: 'sess-demo-1',
    cwd: '/tmp/demo-project',
    model: 'gpt-5.5',
    reasoningEffort: 'high',
    provider: 'OpenAI',
    cliVersion: '0.145.0',
    contextWindow: 200000,
    totalTokens: 128000,
    inputTokens: 100000,
    cachedInputTokens: 40000,
    outputTokens: 2000,
    sessionInputTokens: 100000,
    sessionOutputTokens: 2000,
    sessionTotalTokens: 128000,
    sessionStartedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    lastAssistantAt: new Date(Date.now() - 30_000).toISOString(),
    tools: [
        { id: '1', name: 'exec_command', displayName: 'Shell', status: 'done', summary: 'git status' },
        { id: '2', name: 'apply_patch', displayName: 'Edit', status: 'running', summary: 'src/index.ts' },
    ],
    agents: [
        {
            id: 'a1',
            agentType: 'worker',
            status: 'running',
            summary: 'Implement parser tests first',
            startedAt: Date.now() - 90_000,
        },
    ],
    todos: [
        { step: 'Parse rollouts', status: 'completed' },
        { step: 'Render HUD', status: 'in_progress' },
        { step: 'Ship plugin', status: 'pending' },
    ],
    skills: ['codex-hud-setup'],
    mcpServers: ['browser'],
    rateLimits: {
        primary: { usedPercent: 25, windowMinutes: 300, resetsAt: null },
        secondary: { usedPercent: 85, windowMinutes: 10080, resetsAt: null },
    },
    compactionCount: 1,
    approvalPolicy: 'on-request',
    sandboxType: 'workspace-write',
};
test('full expanded render covers claude-hud-like sections with dense defaults', () => {
    const cfg = defaultConfig('full');
    const out = renderHud({
        snapshot,
        git: { branch: 'main', dirty: true, vcs: 'git' },
        config: cfg,
        color: false,
        width: 160,
        memoryMb: 120.5,
        now: Date.now(),
    });
    // Line1 identity + Line2 context/usage density
    assert.match(out, /gpt-5\.5 high/);
    assert.match(out, /demo-project/);
    assert.match(out, /main\*/);
    assert.match(out, /Context/);
    assert.match(out, /Usage|5h|7d/);
    // Activity lines
    assert.match(out, /Edit|Shell/);
    assert.match(out, /worker: Implement parser tests first/);
    assert.match(out, /Render HUD \(1\/3\)/);
    assert.match(out, /MCP browser|browser/);
    assert.match(out, /Est\.|\$/);
    assert.match(out, /Duration|Cache|compactions/i);
    // High-noise chrome stays off by default in full
    assert.doesNotMatch(out, /\bMem\b|内存|Env |环境 /);
});
test('essential stays closer to claude-hud default activity density', () => {
    const cfg = defaultConfig('essential');
    const out = renderHud({
        snapshot,
        git: { branch: 'main', dirty: true, vcs: 'git' },
        config: cfg,
        color: false,
        width: 160,
        now: Date.now(),
    });
    assert.match(out, /Context/);
    assert.match(out, /Usage|5h|7d/);
    assert.match(out, /Edit|Shell/);
    assert.doesNotMatch(out, /Est\.|\$/);
    assert.doesNotMatch(out, /Duration|时长/);
    assert.doesNotMatch(out, /MCP /);
});
test('chinese labels render context title', () => {
    const cfg = defaultConfig('essential');
    cfg.language = 'zh-Hans';
    const out = renderHud({
        snapshot,
        git: { branch: 'main', dirty: false },
        config: cfg,
        color: false,
        width: 120,
    });
    assert.match(out, /上下文/);
});
test('compact layout is single line', () => {
    const cfg = defaultConfig('essential');
    cfg.lineLayout = 'compact';
    const out = renderHud({
        snapshot,
        git: { branch: 'main', dirty: false },
        config: cfg,
        color: false,
        width: 120,
    });
    assert.equal(out.includes('\n'), false);
    assert.match(out, /Ctx 64%/);
    assert.match(out, /Plan 1\/3/);
});
test('minimal hides tools and todos', () => {
    const out = renderHud({
        snapshot,
        git: { branch: 'main', dirty: true },
        config: defaultConfig('minimal'),
        color: false,
        width: 120,
    });
    assert.match(out, /gpt-5\.5/);
    assert.doesNotMatch(out, /apply_patch|Edit/);
    assert.doesNotMatch(out, /Render HUD/);
});
//# sourceMappingURL=render.test.js.map