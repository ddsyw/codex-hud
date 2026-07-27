import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultConfig } from '../src/config.js';
import { renderFloatHtml } from '../src/float-html.js';
import { emptySnapshot } from '../src/session/parse-rollout.js';
test('renderFloatHtml includes model and context bar markup', () => {
    const snapshot = emptySnapshot({
        model: 'gpt-5.5',
        reasoningEffort: 'high',
        cwd: '/tmp/demo/project',
        totalTokens: 90000,
        contextWindow: 200000,
        tools: [{ id: '1', name: 'shell', displayName: 'Shell', status: 'running' }],
        mcpServers: ['browser'],
        sessionStartedAt: new Date(Date.now() - 60000).toISOString(),
    });
    const html = renderFloatHtml({
        snapshot,
        git: { branch: 'main', dirty: true, vcs: 'git' },
        config: defaultConfig('full'),
        memoryMb: null,
        discovered: true,
    });
    assert.match(html, /gpt-5\.5/);
    assert.match(html, /shell|Shell/i);
    assert.match(html, /browser/);
    assert.match(html, /class="card"/);
    assert.match(html, /class="close"/);
    assert.match(html, /messageHandlers\.hud/);
});
//# sourceMappingURL=float-html.test.js.map