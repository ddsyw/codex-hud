import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultConfig } from '../src/config.js';
import { renderHud } from '../src/render/index.js';
const snapshot = {
    sessionId: 'sess-demo-1',
    cwd: '/tmp/demo-project',
    model: 'gpt-5.5',
    reasoningEffort: 'high',
    contextWindow: 200000,
    totalTokens: 128000,
    tools: [
        { id: '1', name: 'exec_command', status: 'done', summary: 'git status' },
        { id: '2', name: 'apply_patch', status: 'running', summary: 'src/index.ts' },
    ],
    agents: [
        { id: 'a1', agentType: 'worker', status: 'running', summary: 'Implement parser tests first' },
    ],
    todos: [
        { step: 'Parse rollouts', status: 'completed' },
        { step: 'Render HUD', status: 'in_progress' },
        { step: 'Ship plugin', status: 'pending' },
    ],
};
test('expanded essential render includes context tools and todos', () => {
    const out = renderHud({
        snapshot,
        git: { branch: 'main', dirty: true },
        config: defaultConfig('essential'),
        color: false,
        width: 120,
    });
    assert.match(out, /gpt-5\.5 high/);
    assert.match(out, /demo-project/);
    assert.match(out, /main\*/);
    assert.match(out, /Context/);
    assert.match(out, /64%/);
    assert.match(out, /apply_patch/);
    assert.match(out, /worker: Implement parser tests first/);
    assert.match(out, /Render HUD \(1\/3\)/);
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
    assert.doesNotMatch(out, /apply_patch/);
    assert.doesNotMatch(out, /Render HUD/);
});
//# sourceMappingURL=render.test.js.map