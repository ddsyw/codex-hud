import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { applyPreset, loadConfig, saveConfig } from './config.js';
import { patchNativeStatusLine } from './native-statusline.js';
import { floatHud, stopFloatHud } from './float.js';
import { runHookCommand } from './hook.js';
import { buildFrame, isHudDisabled, watchHud } from './watch.js';
import { shouldUseColor } from './render/colors.js';
import { resolveLanguage } from './i18n/labels.js';
export function parseArgs(argv) {
    const args = [...argv];
    let command = 'help';
    if (args[0] && !args[0].startsWith('-')) {
        const cmd = args.shift();
        if (cmd === 'once' || cmd === 'watch' || cmd === 'float' || cmd === 'hook' || cmd === 'setup' || cmd === 'configure' || cmd === 'help') {
            command = cmd;
        }
        else {
            throw new Error(`Unknown command: ${cmd}`);
        }
    }
    const out = { command };
    while (args.length) {
        const token = args.shift();
        switch (token) {
            case '--cwd':
                out.cwd = args.shift();
                break;
            case '--session':
                out.session = args.shift();
                break;
            case '--interval-ms':
                out.intervalMs = Number(args.shift());
                break;
            case '--preset': {
                const p = args.shift();
                if (p === 'full' || p === 'essential' || p === 'minimal')
                    out.preset = p;
                else
                    throw new Error(`Invalid preset: ${p}`);
                break;
            }
            case '--native-statusline':
                out.nativeStatusline = true;
                break;
            case '--no-color':
                out.noColor = true;
                break;
            case '--color':
                out.color = true;
                break;
            case '--width':
                out.width = Number(args.shift());
                break;
            case '--no-git':
                out.noGit = true;
                break;
            case '--language':
                out.language = args.shift();
                break;
            case '--layout': {
                const layout = args.shift();
                if (layout === 'expanded' || layout === 'compact')
                    out.layout = layout;
                else
                    throw new Error(`Invalid layout: ${layout}`);
                break;
            }
            case '--interactive':
            case '-i':
                out.interactive = true;
                break;
            case '--worker':
                out.worker = true;
                break;
            case '--foreground':
            case '-f':
                out.foreground = true;
                break;
            case '--owner-pid':
                out.ownerPid = Number(args.shift());
                break;
            case '--owner-app-pid':
                out.ownerAppPid = Number(args.shift());
                break;
            case '--follow-focus': {
                const v = (args.shift() || '1').toLowerCase();
                out.followFocus = !(v === '0' || v === 'false' || v === 'no');
                break;
            }
            case '--stop':
                out.stop = true;
                break;
            case '--help':
            case '-h':
                out.command = 'help';
                break;
            default:
                throw new Error(`Unknown argument: ${token}`);
        }
    }
    return out;
}
export function helpText() {
    return `codex-hud — companion multi-line HUD for Codex CLI (claude-hud parity)

Usage:
  codex-hud once  [--cwd <path>] [--session <id|path>] [--no-color]
  codex-hud watch [--cwd <path>] [--session <id|path>] [--interval-ms 300]
  codex-hud float [--cwd <path>] [--session <id|path>] [--interval-ms 300]
                  [--foreground] [--stop]
  codex-hud hook   # internal: SessionStart/SessionEnd stdin JSON → 1:1 float
  codex-hud setup [--preset full|essential|minimal] [--native-statusline] [--language en|zh|zh-Hant]
  codex-hud configure [--interactive] [--preset ...] [--layout expanded|compact] [--language ...] [--native-statusline]
  codex-hud help

Float window (macOS recommended):
  Detached glass overlay paired 1:1 with each Codex session (via plugin hooks).
  Default starts in background. Use --foreground to keep attached.
  Close with × button / Esc / ⌘W, or: codex-hud float --stop [--session <id>]

Environment:
  CODEX_HOME           Codex home (default: ~/.codex)
  CODEX_HUD_DISABLE=1  Disable HUD output
  NO_COLOR             Disable ANSI colors
`;
}
async function interactiveConfigure(existing) {
    const rl = readline.createInterface({ input, output });
    try {
        const presetAns = (await rl.question(`Preset [full/essential/minimal] (${existing.preset}): `)).trim();
        const preset = presetAns === 'full' || presetAns === 'essential' || presetAns === 'minimal'
            ? presetAns
            : existing.preset;
        let config = applyPreset(preset, existing);
        const layoutAns = (await rl.question(`Layout [expanded/compact] (${config.lineLayout}): `)).trim();
        if (layoutAns === 'expanded' || layoutAns === 'compact')
            config.lineLayout = layoutAns;
        const langAns = (await rl.question(`Language [en/zh/zh-Hant] (${config.language}): `)).trim();
        if (langAns)
            config.language = resolveLanguage(langAns);
        const askBool = async (label, current) => {
            const ans = (await rl.question(`${label} [${current ? 'Y/n' : 'y/N'}]: `)).trim().toLowerCase();
            if (!ans)
                return current;
            return ans === 'y' || ans === 'yes';
        };
        config.display.showTools = await askBool('Show tools', config.display.showTools);
        config.display.showAgents = await askBool('Show agents', config.display.showAgents);
        config.display.showTodos = await askBool('Show todos', config.display.showTodos);
        config.display.showUsage = await askBool('Show usage limits', config.display.showUsage);
        config.display.showCost = await askBool('Show estimated cost', config.display.showCost);
        config.display.showDuration = await askBool('Show session duration', config.display.showDuration);
        config.display.showSkills = await askBool('Show skills', config.display.showSkills);
        config.display.showMcp = await askBool('Show MCP servers', config.display.showMcp);
        config.display.showMemory = await askBool('Show memory', config.display.showMemory);
        config.display.showPromptCache = await askBool('Show prompt cache', config.display.showPromptCache);
        config.display.showEnvironment = await askBool('Show environment', config.display.showEnvironment);
        config.gitStatus.enabled = await askBool('Show git/jj', config.gitStatus.enabled);
        config.jjStatus.enabled = await askBool('Prefer jj when available', config.jjStatus.enabled);
        config.nativeStatusLine.enabled = await askBool('Enable native Codex statusline', config.nativeStatusLine.enabled);
        config.float.autoFollow = await askBool('Auto-open float with each Codex session', config.float.autoFollow !== false);
        config.float.followFocus = await askBool('Hide float when switching away from Codex (macOS)', config.float.followFocus !== false);
        const preview = await buildFrame({
            cwd: process.cwd(),
            config,
            noGit: false,
            color: false,
            width: 100,
        });
        process.stdout.write('\nPreview:\n');
        process.stdout.write(`${preview}\n\n`);
        const save = await askBool('Save this configuration', true);
        if (!save)
            return existing;
        return config;
    }
    finally {
        rl.close();
    }
}
function applyCliConfigOverrides(config, args) {
    const next = { ...config, display: { ...config.display }, gitStatus: { ...config.gitStatus }, jjStatus: { ...config.jjStatus }, nativeStatusLine: { ...config.nativeStatusLine } };
    if (args.layout)
        next.lineLayout = args.layout;
    if (args.language)
        next.language = resolveLanguage(args.language);
    if (args.nativeStatusline)
        next.nativeStatusLine.enabled = true;
    return next;
}
export async function runCli(argv, env = process.env) {
    let args;
    try {
        args = parseArgs(argv);
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        process.stderr.write(`${message}\n\n${helpText()}`);
        return 1;
    }
    if (args.command === 'help') {
        process.stdout.write(helpText());
        return 0;
    }
    if (isHudDisabled(env) && (args.command === 'once' || args.command === 'watch' || args.command === 'float')) {
        return 0;
    }
    if (args.command === 'setup' || args.command === 'configure') {
        const existing = loadConfig(env);
        let config;
        if (args.command === 'configure' && (args.interactive || (!args.preset && !args.layout && !args.language && !args.nativeStatusline))) {
            // default configure without flags opens interactive when TTY
            if (args.interactive || process.stdin.isTTY) {
                config = await interactiveConfigure(existing);
            }
            else {
                config = applyCliConfigOverrides(existing, args);
            }
        }
        else {
            const preset = args.preset ?? existing.preset ?? 'full';
            config = args.preset ? applyPreset(preset, existing) : { ...existing, display: { ...existing.display } };
            config = applyCliConfigOverrides(config, args);
            if (args.command === 'setup' && !args.preset) {
                config = applyPreset('full', existing);
                config = applyCliConfigOverrides(config, args);
            }
        }
        const configPath = saveConfig(config, env);
        process.stdout.write(`Wrote config: ${configPath}\n`);
        process.stdout.write(`Preset: ${config.preset}  layout: ${config.lineLayout}  language: ${config.language}\n`);
        if (config.nativeStatusLine.enabled || args.nativeStatusline) {
            const tomlPath = path.join(env.CODEX_HOME?.trim() || path.join(os.homedir(), '.codex'), 'config.toml');
            const result = patchNativeStatusLine(tomlPath, config.nativeStatusLine.items);
            if (result.changed) {
                process.stdout.write(`Updated native statusline in ${result.path}\n`);
                if (result.backupPath)
                    process.stdout.write(`Backup: ${result.backupPath}\n`);
            }
            else {
                process.stdout.write(`Native statusline already up to date in ${result.path}\n`);
            }
        }
        const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
        const entry = path.join(pluginRoot, 'dist', 'src', 'index.js');
        process.stdout.write('\nFloating HUD auto-follows Codex sessions (1:1) via plugin hooks.\n');
        process.stdout.write('Manual start / stop:\n');
        process.stdout.write(`  node ${entry} float --cwd "${process.cwd()}"\n`);
        process.stdout.write(`  node ${entry} float --stop\n`);
        process.stdout.write('\nOr terminal companion / tmux:\n');
        process.stdout.write(`  node ${entry} watch --cwd "${process.cwd()}"\n`);
        process.stdout.write(`  tmux split-window -v "node ${entry} watch --cwd '${process.cwd()}'"\n`);
        if (!fs.existsSync(entry)) {
            process.stdout.write(`\nNote: build first with npm run build (missing ${entry}).\n`);
        }
        return 0;
    }
    const config = loadConfig(env);
    const color = shouldUseColor({
        force: args.color,
        noColor: args.noColor,
        env,
        isTTY: Boolean(process.stdout.isTTY),
    });
    if (args.command === 'once') {
        const frame = await buildFrame({
            cwd: args.cwd,
            session: args.session,
            config,
            env,
            color,
            width: args.width,
            noGit: args.noGit,
        });
        process.stdout.write(`${frame}\n`);
        return 0;
    }
    if (args.command === 'hook') {
        return runHookCommand(env);
    }
    if (args.command === 'float') {
        if (args.stop) {
            await stopFloatHud(env, { session: args.session, all: !args.session });
            process.stdout.write(args.session
                ? `codex-hud floating window stopped for session ${args.session}\n`
                : 'codex-hud floating window stopped\n');
            return 0;
        }
        await floatHud({
            cwd: args.cwd,
            session: args.session,
            intervalMs: args.intervalMs,
            config,
            env,
            width: args.width,
            noGit: args.noGit,
            worker: args.worker,
            foreground: args.foreground,
            ownerPid: args.ownerPid,
            ownerAppPid: args.ownerAppPid,
            followFocus: args.followFocus,
        });
        return 0;
    }
    if (args.command !== 'watch') {
        process.stderr.write(`Unknown command: ${args.command}\n\n${helpText()}`);
        return 1;
    }
    await watchHud({
        cwd: args.cwd,
        session: args.session,
        config,
        env,
        color,
        width: args.width,
        noGit: args.noGit,
        intervalMs: args.intervalMs,
    });
    await new Promise(() => {
        /* run forever */
    });
    return 0;
}
//# sourceMappingURL=cli.js.map