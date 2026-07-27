import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { renderFloatHtml } from './float-html.js';
import { collectHudState } from './hud-state.js';
import { getPluginDir } from './paths.js';
import { isHudDisabled } from './watch.js';
function packageRoot() {
    const here = path.dirname(fileURLToPath(import.meta.url));
    return path.resolve(here, '..', '..');
}
function runtimeDir(env) {
    const dir = path.join(getPluginDir(env), 'runtime');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    return dir;
}
function pidPath(env) {
    return path.join(runtimeDir(env), 'float.pid');
}
function htmlPath(env) {
    return path.join(runtimeDir(env), 'float.html');
}
export function resolveFloatScript(env = process.env) {
    const override = env.CODEX_HUD_FLOAT_SCRIPT?.trim();
    if (override && fs.existsSync(override))
        return override;
    const candidates = [
        path.join(packageRoot(), 'scripts', 'float-hud.py'),
        path.join(packageRoot(), 'scripts', 'float-hud-macos.swift'),
    ];
    for (const c of candidates) {
        if (fs.existsSync(c))
            return c;
    }
    throw new Error('float UI script not found');
}
function resolveSwiftSource(env) {
    const override = env.CODEX_HUD_FLOAT_SWIFT?.trim();
    if (override && fs.existsSync(override))
        return override;
    const p = path.join(packageRoot(), 'scripts', 'float-hud-macos.swift');
    return fs.existsSync(p) ? p : null;
}
function ensureMacBinary(env) {
    const src = resolveSwiftSource(env);
    if (!src)
        throw new Error('float-hud-macos.swift missing');
    const out = path.join(runtimeDir(env), 'float-hud-macos');
    let needsBuild = !fs.existsSync(out);
    if (!needsBuild) {
        const s = fs.statSync(src).mtimeMs;
        const o = fs.statSync(out).mtimeMs;
        needsBuild = s > o;
    }
    if (needsBuild) {
        const result = spawnSync('swiftc', ['-O', '-o', out, src, '-framework', 'AppKit', '-framework', 'WebKit'], { encoding: 'utf8' });
        if (result.status !== 0) {
            throw new Error(`Failed to build macOS float window:\n${result.stderr || result.stdout || 'swiftc error'}`);
        }
        try {
            fs.chmodSync(out, 0o755);
        }
        catch {
            // ignore
        }
    }
    return out;
}
function parsePidState(raw) {
    const text = raw.trim();
    if (!text)
        return {};
    if (text.startsWith('{')) {
        try {
            const parsed = JSON.parse(text);
            return {
                worker: Number.isFinite(Number(parsed.worker)) ? Number(parsed.worker) : undefined,
                ui: Number.isFinite(Number(parsed.ui)) ? Number(parsed.ui) : undefined,
            };
        }
        catch {
            return {};
        }
    }
    const pid = Number(text.split(/\s+/)[0]);
    return Number.isFinite(pid) && pid > 0 ? { worker: pid } : {};
}
function readPidState(env) {
    const file = pidPath(env);
    try {
        if (!fs.existsSync(file))
            return {};
        return parsePidState(fs.readFileSync(file, 'utf8'));
    }
    catch {
        return {};
    }
}
function writePidState(env, state) {
    fs.writeFileSync(pidPath(env), `${JSON.stringify(state)}\n`, { encoding: 'utf8', mode: 0o600 });
}
function killPid(pid, signal = 'SIGTERM') {
    if (!pid || !Number.isFinite(pid) || pid <= 0)
        return;
    try {
        process.kill(pid, signal);
    }
    catch {
        // already gone or not permitted
    }
}
function sleepSync(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        // short busy-wait; stop path only
    }
}
function listProcessCommands() {
    try {
        const result = spawnSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8' });
        if (result.status !== 0 || !result.stdout)
            return [];
        const out = [];
        for (const line of result.stdout.split('\n')) {
            const trimmed = line.trim();
            if (!trimmed)
                continue;
            const match = trimmed.match(/^(\d+)\s+(.*)$/);
            if (!match)
                continue;
            const pid = Number(match[1]);
            if (!Number.isFinite(pid) || pid <= 0)
                continue;
            out.push({ pid, command: match[2] });
        }
        return out;
    }
    catch {
        return [];
    }
}
function isFloatUiProcess(command) {
    // Compiled mac overlay, or python fallback host.
    if (/(?:^|\/)float-hud-macos(?:\s|$)/.test(command))
        return true;
    if (/(?:^|\s)(?:python3?|python)\s+.*float-hud\.py(?:\s|$)/.test(command))
        return true;
    return false;
}
function isFloatWorkerProcess(command) {
    // Require node + index.js + float --worker so shell wrappers are not matched.
    return /(?:^|\/)node(?:\s+).*index\.js\s+float\s+--worker(?:\s|$)/.test(command);
}
/** Best-effort cleanup for orphaned UI/worker processes left without a pid file. */
function killOrphanFloatProcesses(env, opts = {}) {
    const self = process.pid;
    const includeWorkers = opts.includeWorkers ?? false;
    const seen = new Set();
    for (const proc of listProcessCommands()) {
        if (proc.pid === self || seen.has(proc.pid))
            continue;
        const hitUi = isFloatUiProcess(proc.command);
        const hitWorker = includeWorkers && isFloatWorkerProcess(proc.command);
        if (!hitUi && !hitWorker)
            continue;
        seen.add(proc.pid);
        killPid(proc.pid, 'SIGTERM');
    }
    sleepSync(60);
    for (const pid of seen) {
        killPid(pid, 'SIGKILL');
    }
}
export function stopExisting(env = process.env, opts = {}) {
    const file = pidPath(env);
    const state = readPidState(env);
    const self = process.pid;
    const includeWorkers = opts.includeWorkers ?? !process.argv.includes('--worker');
    // Prefer graceful shutdown of the worker first (it owns the UI child).
    if (state.worker && state.worker !== self)
        killPid(state.worker, 'SIGTERM');
    if (state.ui && state.ui !== self)
        killPid(state.ui, 'SIGTERM');
    // Give handlers a moment, then force-kill leftovers.
    sleepSync(80);
    if (state.worker && state.worker !== self)
        killPid(state.worker, 'SIGKILL');
    if (state.ui && state.ui !== self)
        killPid(state.ui, 'SIGKILL');
    // Orphans from older builds / crashed workers.
    killOrphanFloatProcesses(env, { includeWorkers });
    try {
        if (fs.existsSync(file))
            fs.unlinkSync(file);
    }
    catch {
        // ignore
    }
}
function entryScriptPath() {
    return fileURLToPath(new URL('./index.js', import.meta.url));
}
/**
 * Launch floating HUD.
 * Default: detach to background (no Terminal window needed after start).
 */
export async function floatHud(options = {}) {
    const env = options.env ?? process.env;
    if (isHudDisabled(env)) {
        process.stderr.write('codex-hud is disabled via CODEX_HUD_DISABLE\n');
        return;
    }
    // Parent launcher: spawn detached worker and exit.
    if (!options.worker && !options.foreground) {
        stopExisting(env);
        const args = [
            entryScriptPath(),
            'float',
            '--worker',
            ...(options.cwd ? ['--cwd', options.cwd] : []),
            ...(options.session ? ['--session', options.session] : []),
            ...(options.intervalMs ? ['--interval-ms', String(options.intervalMs)] : []),
            ...(options.width ? ['--width', String(options.width)] : []),
            ...(options.noGit ? ['--no-git'] : []),
        ];
        const child = spawn(process.execPath, args, {
            detached: true,
            stdio: 'ignore',
            env,
        });
        child.unref();
        process.stdout.write(`codex-hud floating window started (pid ${child.pid ?? '?'})\n` +
            `No Terminal UI needed — look for the glass overlay near the top-right.\n` +
            `Close with the × button, Esc, ⌘W, or: node ${entryScriptPath()} float --stop\n`);
        return;
    }
    // Worker / foreground path
    stopExisting(env);
    writePidState(env, { worker: process.pid });
    const config = options.config ?? loadConfig(env);
    const intervalMs = options.intervalMs ?? config.refreshMs ?? 300;
    const frameFile = htmlPath(env);
    fs.writeFileSync(frameFile, renderFloatHtml(await collectHudState({ ...options, config, env })), 'utf8');
    let child;
    if (process.platform === 'darwin') {
        const bin = ensureMacBinary(env);
        child = spawn(bin, [frameFile], {
            detached: false,
            stdio: 'ignore',
            env,
        });
    }
    else {
        // Linux fallback: polished-enough tk window reading HTML as text is weak;
        // keep python path reading a .txt sidecar for non-mac.
        const textFile = frameFile.replace(/\.html$/, '.txt');
        const py = path.join(packageRoot(), 'scripts', 'float-hud.py');
        child = spawn(process.platform === 'win32' ? 'python' : 'python3', [py, textFile], {
            stdio: 'ignore',
            env: { ...env, CODEX_HUD_FLOAT_POLL_MS: String(intervalMs) },
        });
    }
    writePidState(env, { worker: process.pid, ui: child.pid });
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
        sleepSync(50);
        try {
            if (child.pid)
                child.kill('SIGKILL');
        }
        catch {
            // ignore
        }
        try {
            fs.unlinkSync(pidPath(env));
        }
        catch {
            // ignore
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
    const tick = async () => {
        if (closed)
            return;
        try {
            const live = loadConfig(env);
            const state = await collectHudState({
                cwd: options.cwd,
                session: options.session,
                config: live,
                env,
                noGit: options.noGit,
            });
            fs.writeFileSync(frameFile, renderFloatHtml(state), 'utf8');
            if (process.platform !== 'darwin') {
                const textFile = frameFile.replace(/\.html$/, '.txt');
                // plain fallback: strip tags roughly for py window
                const plain = renderFloatHtml(state)
                    .replace(/<style[\s\S]*?<\/style>/gi, '')
                    .replace(/<[^>]+>/g, ' ')
                    .replace(/\s+/g, ' ')
                    .trim();
                fs.writeFileSync(textFile, plain + '\n', 'utf8');
            }
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            fs.writeFileSync(frameFile, `<html><body style="font-family:sans-serif;background:#111;color:#f88;padding:16px">codex-hud error<br/>${message}</body></html>`, 'utf8');
        }
    };
    await tick();
    const timer = setInterval(() => {
        void tick();
    }, intervalMs);
    await new Promise((resolve) => {
        child.on('exit', () => {
            clearInterval(timer);
            cleanup();
            resolve();
        });
    });
}
export async function stopFloatHud(env = process.env) {
    stopExisting(env);
}
//# sourceMappingURL=float.js.map