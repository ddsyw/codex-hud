import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPreset, loadConfig, saveConfig } from './config.js';
import { patchNativeStatusLine } from './native-statusline.js';
import { buildFrame, isHudDisabled, watchHud } from './watch.js';
import { shouldUseColor } from './render/colors.js';
import { resolveLanguage } from './i18n/labels.js';
export function parseArgs(argv) {
    const args = [...argv];
    let command = 'help';
    if (args[0] && !args[0].startsWith('-')) {
        const cmd = args.shift();
        if (cmd === 'once' || cmd === 'watch' || cmd === 'setup' || cmd === 'configure' || cmd === 'help') {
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
    return `codex-hud — companion multi-line HUD for Codex CLI

Usage:
  codex-hud once  [--cwd <path>] [--session <id|path>] [--no-color]
  codex-hud watch [--cwd <path>] [--session <id|path>] [--interval-ms 300]
  codex-hud setup [--preset essential|full|minimal] [--native-statusline] [--language en|zh]
  codex-hud configure [--preset ...] [--layout expanded|compact] [--language en|zh] [--native-statusline]
  codex-hud help

Environment:
  CODEX_HOME           Codex home (default: ~/.codex)
  CODEX_HUD_DISABLE=1  Disable HUD output
  NO_COLOR             Disable ANSI colors
`;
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
    if (isHudDisabled(env) && (args.command === 'once' || args.command === 'watch')) {
        return 0;
    }
    if (args.command === 'setup' || args.command === 'configure') {
        const existing = loadConfig(env);
        const preset = args.preset ?? existing.preset ?? 'essential';
        const config = args.preset ? applyPreset(preset, existing) : { ...existing };
        if (args.layout)
            config.lineLayout = args.layout;
        if (args.language) {
            config.language = resolveLanguage(args.language);
        }
        if (args.nativeStatusline) {
            config.nativeStatusLine.enabled = true;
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
        process.stdout.write('\nStart companion HUD in another terminal:\n');
        process.stdout.write(`  node ${entry} watch --cwd "${process.cwd()}"\n`);
        process.stdout.write('\ntmux example:\n');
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
    // watch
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
    // keep process alive
    await new Promise(() => {
        /* run forever */
    });
    return 0;
}
//# sourceMappingURL=cli.js.map