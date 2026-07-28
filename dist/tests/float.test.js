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
import { resolveOwnerBinding } from '../src/float.js';
test('resolveOwnerBinding returns a positive owner pid from current process chain', () => {
    const binding = resolveOwnerBinding(process.pid, process.env);
    assert.equal(typeof binding.ownerPid, 'number');
    assert.ok(binding.ownerPid > 0);
});
test('resolveOwnerBinding honors CODEX_HUD_OWNER_PID env override', () => {
    const binding = resolveOwnerBinding(1, {
        ...process.env,
        CODEX_HUD_OWNER_PID: '424242',
        CODEX_HUD_OWNER_APP_PID: '434343',
    });
    assert.equal(binding.ownerPid, 424242);
    assert.equal(binding.ownerAppPid, 434343);
});
test('float meta + focus-session files are written for a worker-less claim path', async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-focus-'));
    const env = { ...process.env, HOME: home, CODEX_HOME: path.join(home, '.codex') };
    // Start a short-lived float worker with fake owner pids; stop quickly.
    const { floatHud, stopFloatHud } = await import('../src/float.js');
    const session = 'focus-sess-new';
    // foreground would block; use detached then stop
    await floatHud({
        cwd: home,
        session,
        env,
        ownerPid: process.pid,
        ownerAppPid: process.pid,
        followFocus: true,
    });
    // give worker a moment
    await new Promise((r) => setTimeout(r, 400));
    const meta = path.join(home, '.codex', 'plugins', 'codex-hud', 'runtime', 'sessions', session, 'float.meta.json');
    const focus = path.join(home, '.codex', 'plugins', 'codex-hud', 'runtime', 'focus-session');
    assert.equal(fs.existsSync(meta) || fs.existsSync(focus), true);
    if (fs.existsSync(focus)) {
        const raw = fs.readFileSync(focus, 'utf8');
        assert.ok(raw.includes(session));
    }
    if (fs.existsSync(meta)) {
        const parsed = JSON.parse(fs.readFileSync(meta, 'utf8'));
        assert.equal(parsed.session, session);
        assert.ok(parsed.lastActiveAt > 0);
    }
    await stopFloatHud(env, { session });
});
import { isCodexSessionAlive } from '../src/float.js';
test('isCodexSessionAlive is true for current process owner fallback without session', () => {
    // No session id + living owner pid (this test process) => true
    assert.equal(isCodexSessionAlive(undefined, process.pid), true);
});
test('isCodexSessionAlive is false for dead owner without session match', () => {
    assert.equal(isCodexSessionAlive('no-such-session-xyz', 99999999), false);
});
//# sourceMappingURL=float.test.js.map