import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { patchNativeStatusLine } from '../src/native-statusline.js';
test('creates [tui] status_line block when missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-toml-'));
    const file = path.join(dir, 'config.toml');
    fs.writeFileSync(file, 'model = "gpt-5.5"\n');
    const result = patchNativeStatusLine(file, ['model-with-reasoning', 'context-used']);
    assert.equal(result.changed, true);
    const text = fs.readFileSync(file, 'utf8');
    assert.match(text, /\[tui\]/);
    assert.match(text, /status_line = \["model-with-reasoning", "context-used"\]/);
    assert.match(text, /status_line_use_colors = true/);
    assert.ok(result.backupPath && fs.existsSync(result.backupPath));
});
test('updates existing status_line assignment', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-toml-'));
    const file = path.join(dir, 'config.toml');
    fs.writeFileSync(file, `[tui]\nstatus_line = ["model"]\nstatus_line_use_colors = false\n`);
    const result = patchNativeStatusLine(file, ['git-branch', 'context-used']);
    assert.equal(result.changed, true);
    const text = fs.readFileSync(file, 'utf8');
    assert.match(text, /status_line = \["git-branch", "context-used"\]/);
    assert.match(text, /status_line_use_colors = false/);
});
//# sourceMappingURL=native-statusline.test.js.map