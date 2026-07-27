import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { discoverSessions, resolveSession } from '../src/session/discover.js';
function writeRollout(home, rel, cwd, sessionId, mtimeMs) {
    const full = path.join(home, 'sessions', rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, JSON.stringify({
        timestamp: new Date(mtimeMs).toISOString(),
        type: 'session_meta',
        payload: { session_id: sessionId, id: sessionId, cwd },
    }) + '\n');
    fs.utimesSync(full, new Date(mtimeMs / 1000), new Date(mtimeMs / 1000));
    return full;
}
test('resolveSession prefers cwd match over newer unrelated session', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-disc-'));
    const now = Date.now();
    writeRollout(home, '2026/07/24/rollout-a.jsonl', '/tmp/project-a', 'a', now - 1000);
    writeRollout(home, '2026/07/24/rollout-b.jsonl', '/tmp/project-b', 'b', now);
    const resolved = resolveSession({
        cwd: '/tmp/project-a',
        codexHome: home,
        now,
        freshnessMs: 60_000,
    });
    assert.ok(resolved);
    assert.equal(resolved?.sessionId, 'a');
});
test('resolveSession can open explicit path', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-disc-'));
    const now = Date.now();
    const file = writeRollout(home, '2026/07/24/rollout-x.jsonl', '/tmp/x', 'x', now);
    const resolved = resolveSession({ session: file, codexHome: home, now });
    assert.equal(resolved?.path, file);
    assert.equal(discoverSessions({ codexHome: home }).length, 1);
});
test('readSessionMeta handles large first-line session_meta', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-bigmeta-'));
    const full = path.join(home, 'sessions', '2026', '07', '24', 'rollout-big.jsonl');
    fs.mkdirSync(path.dirname(full), { recursive: true });
    const padding = 'x'.repeat(30_000);
    const meta = {
        timestamp: new Date().toISOString(),
        type: 'session_meta',
        payload: {
            session_id: 'big-1',
            id: 'big-1',
            cwd: '/tmp/big-project',
            base_instructions: { text: padding },
        },
    };
    fs.writeFileSync(full, JSON.stringify(meta) + '\n');
    const resolved = resolveSession({
        cwd: '/tmp/big-project',
        codexHome: home,
        now: Date.now(),
        freshnessMs: 60_000,
    });
    assert.equal(resolved?.sessionId, 'big-1');
    assert.equal(resolved?.cwd, '/tmp/big-project');
});
//# sourceMappingURL=discover.test.js.map