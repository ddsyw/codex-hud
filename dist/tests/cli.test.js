import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../src/cli.js';
import { isHudDisabled } from '../src/watch.js';
test('parseArgs reads once options', () => {
    const args = parseArgs(['once', '--cwd', '/tmp/x', '--no-color', '--session', 'abc']);
    assert.equal(args.command, 'once');
    assert.equal(args.cwd, '/tmp/x');
    assert.equal(args.noColor, true);
    assert.equal(args.session, 'abc');
});
test('isHudDisabled treats truthy values as disabled', () => {
    assert.equal(isHudDisabled({ CODEX_HUD_DISABLE: '1' }), true);
    assert.equal(isHudDisabled({ CODEX_HUD_DISABLE: 'false' }), false);
    assert.equal(isHudDisabled({}), false);
});
test('parseArgs accepts float command', () => {
    const args = parseArgs(['float', '--cwd', '/tmp/proj', '--interval-ms', '500']);
    assert.equal(args.command, 'float');
    assert.equal(args.cwd, '/tmp/proj');
    assert.equal(args.intervalMs, 500);
});
//# sourceMappingURL=cli.test.js.map