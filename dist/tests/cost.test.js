import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateCostUsd, formatUsd } from '../src/cost.js';
test('estimateCostUsd returns positive amount', () => {
    const cost = estimateCostUsd({ inputTokens: 1_000_000, cachedInputTokens: 200_000, outputTokens: 100_000 });
    assert.ok(cost !== null && cost > 0);
    assert.match(formatUsd(cost), /^\$/);
});
//# sourceMappingURL=cost.test.js.map