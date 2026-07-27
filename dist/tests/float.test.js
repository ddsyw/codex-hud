import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { resolveFloatScript } from '../src/float.js';
test('resolveFloatScript finds repo scripts/float-hud.py', () => {
    const script = resolveFloatScript(process.env);
    assert.ok(fs.existsSync(script));
    assert.ok(script.endsWith('float-hud.py'));
});
//# sourceMappingURL=float.test.js.map