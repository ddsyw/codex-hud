import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { resolveFloatScript, stopExisting } from '../src/float.js';
test('resolveFloatScript finds repo scripts/float-hud.py', () => {
    const script = resolveFloatScript(process.env);
    assert.ok(fs.existsSync(script));
    assert.ok(script.endsWith('float-hud.py'));
});
test('stopExisting removes stale pid file without throwing', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-float-'));
    const env = { ...process.env, HOME: home, CODEX_HOME: path.join(home, '.codex') };
    const runtime = path.join(home, '.codex', 'plugins', 'codex-hud', 'runtime');
    fs.mkdirSync(runtime, { recursive: true });
    const pidFile = path.join(runtime, 'float.pid');
    fs.writeFileSync(pidFile, JSON.stringify({ worker: 99999999, ui: 99999998 }) + '\n');
    stopExisting(env);
    assert.equal(fs.existsSync(pidFile), false);
});
test('stopExisting can target session-scoped pid file', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-float-sess-'));
    const env = { ...process.env, HOME: home, CODEX_HOME: path.join(home, '.codex') };
    const runtime = path.join(home, '.codex', 'plugins', 'codex-hud', 'runtime', 'sessions', 'sess1');
    fs.mkdirSync(runtime, { recursive: true });
    const pidFile = path.join(runtime, 'float.pid');
    fs.writeFileSync(pidFile, JSON.stringify({ worker: 99999997, ui: 99999996, session: 'sess1' }) + '\n');
    stopExisting(env, { session: 'sess1' });
    assert.equal(fs.existsSync(pidFile), false);
});
//# sourceMappingURL=float.test.js.map