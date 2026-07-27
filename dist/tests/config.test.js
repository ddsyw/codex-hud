import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { applyPreset, defaultConfig, loadConfig, mergeConfig, saveConfig } from '../src/config.js';
test('defaultConfig() uses full preset', () => {
    const cfg = defaultConfig();
    assert.equal(cfg.preset, 'full');
    assert.equal(cfg.display.showMcp, true);
    assert.equal(cfg.display.showSkills, true);
    assert.equal(cfg.display.showCost, true);
});
test('default essential preset enables tools and todos', () => {
    const cfg = defaultConfig('essential');
    assert.equal(cfg.display.showTools, true);
    assert.equal(cfg.display.showTodos, true);
    assert.equal(cfg.display.showGit, true);
    assert.equal(cfg.display.showUsage, true);
});
test('minimal preset hides tools and project', () => {
    const cfg = defaultConfig('minimal');
    assert.equal(cfg.display.showTools, false);
    assert.equal(cfg.display.showProject, false);
    assert.equal(cfg.display.showContextBar, true);
});
test('full preset enables cost duration skills mcp cache, not noisy chrome', () => {
    const cfg = defaultConfig('full');
    assert.equal(cfg.display.showCost, true);
    assert.equal(cfg.display.showDuration, true);
    assert.equal(cfg.display.showSkills, true);
    assert.equal(cfg.display.showMcp, true);
    assert.equal(cfg.display.showPromptCache, true);
    assert.equal(cfg.display.showMemory, false);
    assert.equal(cfg.display.showEnvironment, false);
    assert.equal(cfg.display.showVersion, false);
    assert.equal(cfg.display.showProvider, false);
});
test('mergeConfig preserves custom thresholds and display overrides', () => {
    const cfg = mergeConfig({
        preset: 'essential',
        thresholds: { contextWarning: 50, contextCritical: 90 },
        display: { showGit: false },
    });
    assert.equal(cfg.thresholds.contextWarning, 50);
    assert.equal(cfg.thresholds.contextCritical, 90);
    assert.equal(cfg.display.showGit, false);
    assert.equal(cfg.display.showTools, true);
});
test('saveConfig and loadConfig roundtrip under CODEX_HOME', () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-hud-cfg-'));
    const env = { ...process.env, CODEX_HOME: home };
    const cfg = applyPreset('full');
    cfg.lineLayout = 'compact';
    const saved = saveConfig(cfg, env);
    assert.ok(fs.existsSync(saved));
    const loaded = loadConfig(env);
    assert.equal(loaded.preset, 'full');
    assert.equal(loaded.lineLayout, 'compact');
    assert.equal(loaded.display.showAheadBehind, true);
});
test('mergeConfig accepts chinese language aliases', () => {
    const cfg = mergeConfig({ language: 'zh' });
    assert.equal(cfg.language, 'zh-Hans');
    assert.equal(cfg.display.showAgents, true);
    const tw = mergeConfig({ language: 'zh-TW' });
    assert.equal(tw.language, 'zh-Hant');
});
//# sourceMappingURL=config.test.js.map