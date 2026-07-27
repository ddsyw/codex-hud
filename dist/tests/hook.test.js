import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHookEvent, handleCodexHook } from '../src/hook.js';
test('parseHookEvent reads SessionStart payload', () => {
    const event = parseHookEvent(JSON.stringify({
        hook_event_name: 'SessionStart',
        cwd: '/tmp/demo',
        session_id: 'abc-123',
        source: 'startup',
        model: 'gpt-5.5',
        permission_mode: 'default',
        transcript_path: null,
    }));
    assert.equal(event?.hook_event_name, 'SessionStart');
    assert.equal(event?.session_id, 'abc-123');
});
test('handleCodexHook no-ops on empty / unknown events', async () => {
    assert.equal(await handleCodexHook(''), 0);
    assert.equal(await handleCodexHook('{"hook_event_name":"Stop"}'), 0);
});
//# sourceMappingURL=hook.test.js.map