import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseRolloutContent, parseRolloutFile, RolloutTailer } from '../src/session/parse-rollout.js';
const here = path.dirname(fileURLToPath(import.meta.url));
// dist/tests -> repo root fixtures
const fixture = fs.existsSync(path.join(here, 'fixtures', 'sample-rollout.jsonl'))
    ? path.join(here, 'fixtures', 'sample-rollout.jsonl')
    : path.join(here, '..', '..', 'tests', 'fixtures', 'sample-rollout.jsonl');
test('parses model, tokens, tools, and plan from rollout fixture', () => {
    const snap = parseRolloutFile(fixture);
    assert.equal(snap.sessionId, 'sess-demo-1');
    assert.equal(snap.cwd, '/tmp/demo-project');
    assert.equal(snap.model, 'gpt-5.5');
    assert.equal(snap.reasoningEffort, 'high');
    assert.equal(snap.contextWindow, 200000);
    assert.equal(snap.totalTokens, 12800);
    assert.equal(snap.todos.length, 3);
    assert.equal(snap.todos[0]?.status, 'in_progress');
    const exec = snap.tools.find((t) => t.name === 'exec_command');
    assert.ok(exec);
    assert.equal(exec?.status, 'done');
    assert.equal(exec?.summary, 'git status');
    const patch = snap.tools.find((t) => t.name === 'apply_patch' || t.name.endsWith('apply_patch'));
    assert.equal(patch?.status, 'running');
    assert.ok((snap.agents?.length ?? 0) >= 1);
    assert.equal(snap.agents?.[0]?.agentType, 'worker');
    assert.equal(snap.agents?.[0]?.status, 'running');
});
test('ignores malformed lines', () => {
    const snap = parseRolloutContent('not-json\n{"timestamp":"t","type":"session_meta","payload":{"session_id":"x","cwd":"/a"}}\n');
    assert.equal(snap.sessionId, 'x');
    assert.equal(snap.cwd, '/a');
});
test('RolloutTailer incrementally consumes appended lines', () => {
    const dir = fs.mkdtempSync(path.join(path.dirname(fixture), 'tail-'));
    const file = path.join(dir, 'rollout.jsonl');
    fs.writeFileSync(file, '');
    const tailer = new RolloutTailer(file);
    assert.equal(tailer.refresh().tools.length, 0);
    fs.appendFileSync(file, '{"timestamp":"t","type":"response_item","payload":{"type":"function_call","id":"fc","name":"exec_command","arguments":"{\\"cmd\\":\\"ls\\"}","call_id":"c1"}}\n');
    const snap = tailer.refresh();
    assert.equal(snap.tools.length, 1);
    assert.equal(snap.tools[0]?.name, 'exec_command');
    fs.rmSync(dir, { recursive: true, force: true });
});
//# sourceMappingURL=parse-rollout.test.js.map