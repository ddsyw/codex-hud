import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { buildFrame, isHudDisabled } from './watch.js';
function packageRoot() {
    // dist/src/float.js -> repo root
    const here = path.dirname(fileURLToPath(import.meta.url));
    return path.resolve(here, '..', '..');
}
export function resolveFloatScript(env = process.env) {
    const override = env.CODEX_HUD_FLOAT_SCRIPT?.trim();
    if (override && fs.existsSync(override))
        return override;
    const candidates = [
        path.join(packageRoot(), 'scripts', 'float-hud.py'),
        // plugin cache layout: <plugin>/dist/src + <plugin>/scripts
        path.join(packageRoot(), '..', 'scripts', 'float-hud.py'),
    ];
    for (const c of candidates) {
        if (fs.existsSync(c))
            return c;
    }
    throw new Error('float-hud.py not found. Reinstall codex-hud or set CODEX_HUD_FLOAT_SCRIPT to the script path.');
}
function whichPython(env) {
    const override = env.CODEX_HUD_PYTHON?.trim();
    if (override)
        return override;
    return process.platform === 'win32' ? 'python' : 'python3';
}
export async function floatHud(options = {}) {
    const env = options.env ?? process.env;
    if (isHudDisabled(env)) {
        process.stderr.write('codex-hud is disabled via CODEX_HUD_DISABLE\n');
        return;
    }
    const script = resolveFloatScript(env);
    const python = whichPython(env);
    const framePath = path.join(os.tmpdir(), `codex-hud-float-${process.pid}.txt`);
    const config = options.config ?? loadConfig(env);
    const intervalMs = options.intervalMs ?? config.refreshMs ?? 300;
    const width = options.width ?? config.maxWidth ?? 52;
    fs.writeFileSync(framePath, 'starting…\n', 'utf8');
    let child;
    try {
        child = spawn(python, [script, framePath], {
            env: {
                ...env,
                CODEX_HUD_FLOAT_POLL_MS: String(Math.max(100, Math.min(intervalMs, 1000))),
                CODEX_HUD_FLOAT_WIDTH: String(width),
            },
            stdio: ['ignore', 'inherit', 'inherit'],
        });
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        throw new Error(`Failed to launch float window via ${python}: ${message}`);
    }
    let closed = false;
    const cleanup = () => {
        if (closed)
            return;
        closed = true;
        try {
            if (child.pid && !child.killed)
                child.kill('SIGTERM');
        }
        catch {
            // ignore
        }
        try {
            fs.unlinkSync(framePath);
        }
        catch {
            // ignore
        }
    };
    child.on('exit', () => {
        cleanup();
        process.exitCode = process.exitCode ?? 0;
    });
    const writeFrame = async () => {
        if (closed)
            return;
        try {
            // reload config each tick so configure --preset applies live
            const liveConfig = loadConfig(env);
            const frame = await buildFrame({
                cwd: options.cwd,
                session: options.session,
                config: liveConfig,
                env,
                color: false,
                width,
                noGit: options.noGit,
            });
            const payload = frame.trimEnd() + '\n';
            fs.writeFileSync(framePath, payload, 'utf8');
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            fs.writeFileSync(framePath, `codex-hud error:\n${message}\n`, 'utf8');
        }
    };
    process.on('SIGINT', () => {
        cleanup();
        process.exit(0);
    });
    process.on('SIGTERM', () => {
        cleanup();
        process.exit(0);
    });
    await writeFrame();
    const timer = setInterval(() => {
        void writeFrame();
    }, intervalMs);
    await new Promise((resolve) => {
        child.on('exit', () => {
            clearInterval(timer);
            cleanup();
            resolve();
        });
    });
}
//# sourceMappingURL=float.js.map