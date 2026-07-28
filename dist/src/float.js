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
function runtimeRoot(env) {
    const dir = path.join(getPluginDir(env), 'runtime');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    return dir;
}
function sanitizeSessionId(sessionId) {
    return sessionId.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 96) || 'session';
}
/** Per-session runtime dir; legacy single-float lives at runtime root. */
function instanceDir(env, sessionId) {
    if (!sessionId)
        return runtimeRoot(env);
    const dir = path.join(runtimeRoot(env), 'sessions', sanitizeSessionId(sessionId));
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    return dir;
}
function pidPath(env, sessionId) {
    return path.join(instanceDir(env, sessionId), 'float.pid');
}
function htmlPath(env, sessionId) {
    return path.join(instanceDir(env, sessionId), 'float.html');
}
function metaPath(env, sessionId) {
    return path.join(instanceDir(env, sessionId), 'float.meta.json');
}
function focusSessionPath(env) {
    return path.join(runtimeRoot(env), 'focus-session');
}
function projectKey(cwd) {
    if (!cwd)
        return undefined;
    const cleaned = cwd.replace(/[\\/]+$/, '');
    const base = path.basename(cleaned);
    return base || cleaned;
}
function readFloatMeta(env, sessionId) {
    try {
        const raw = fs.readFileSync(metaPath(env, sessionId), 'utf8');
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object')
            return null;
        return parsed;
    }
    catch {
        return null;
    }
}
function writeFloatMeta(env, meta, sessionId) {
    fs.writeFileSync(metaPath(env, sessionId), `${JSON.stringify(meta)}\n`, {
        encoding: 'utf8',
        mode: 0o600,
    });
}
/** Mark this session as the focused/active float target (new Codex window wins). */
function claimFocusSession(env, sessionId, at = Date.now()) {
    if (!sessionId)
        return;
    try {
        fs.writeFileSync(focusSessionPath(env), `${sessionId}\n${at}\n`, {
            encoding: 'utf8',
            mode: 0o600,
        });
    }
    catch {
        // ignore
    }
}
function activityTimestamp(lastEventAt) {
    if (!lastEventAt)
        return 0;
    const ms = Date.parse(lastEventAt);
    return Number.isFinite(ms) ? ms : 0;
}
function slotForSession(sessionId) {
    if (!sessionId)
        return 0;
    let hash = 0;
    for (let i = 0; i < sessionId.length; i++) {
        hash = (hash * 33 + sessionId.charCodeAt(i)) >>> 0;
    }
    return hash % 5;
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
    const out = path.join(runtimeRoot(env), 'float-hud-macos');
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
                session: typeof parsed.session === 'string' ? parsed.session : undefined,
                cwd: typeof parsed.cwd === 'string' ? parsed.cwd : undefined,
                ownerPid: Number.isFinite(Number(parsed.ownerPid)) ? Number(parsed.ownerPid) : undefined,
                ownerAppPid: Number.isFinite(Number(parsed.ownerAppPid))
                    ? Number(parsed.ownerAppPid)
                    : undefined,
            };
        }
        catch {
            return {};
        }
    }
    const pid = Number(text.split(/\s+/)[0]);
    return Number.isFinite(pid) && pid > 0 ? { worker: pid } : {};
}
function readPidState(env, sessionId) {
    const file = pidPath(env, sessionId);
    try {
        if (!fs.existsSync(file))
            return {};
        return parsePidState(fs.readFileSync(file, 'utf8'));
    }
    catch {
        return {};
    }
}
function writePidState(env, state, sessionId) {
    fs.writeFileSync(pidPath(env, sessionId), `${JSON.stringify(state)}\n`, {
        encoding: 'utf8',
        mode: 0o600,
    });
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
function isAlive(pid) {
    if (!pid || !Number.isFinite(pid) || pid <= 0)
        return false;
    try {
        process.kill(pid, 0);
        return true;
    }
    catch (err) {
        // EPERM => process exists but we can't signal it.
        return Boolean(err && typeof err === 'object' && 'code' in err && err.code === 'EPERM');
    }
}
function sleepSync(ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        // short busy-wait; stop path only
    }
}
/**
 * True while the Codex process for this session still exists.
 * Prefer session-id match in the process table so we still exit when ownerPid
 * was resolved to a long-lived host (Orca/Terminal) instead of codex itself.
 */
export function isCodexSessionAlive(sessionId, ownerPid) {
    const table = listProcessTable();
    const byPid = new Map(table.map((r) => [r.pid, r]));
    const isCodexRow = (command) => {
        if (/codex-hud/i.test(command))
            return false;
        if (/float\s+--worker/i.test(command))
            return false;
        return looksLikeCodexCli(command) || /(?:^|[\/])codex(?:\s|$)/i.test(command);
    };
    if (sessionId) {
        for (const row of table) {
            if (!isCodexRow(row.command))
                continue;
            if (row.command.includes(sessionId))
                return true;
        }
    }
    if (ownerPid && isAlive(ownerPid)) {
        const row = byPid.get(ownerPid);
        if (!row)
            return true; // pid exists but ps raced — keep alive
        // If owner is clearly codex, trust it. If owner is a host GUI/helper, do not
        // keep the float alive solely because Orca/Terminal is still running.
        if (isCodexRow(row.command))
            return true;
        if (sessionId)
            return false;
        return true;
    }
    return false;
}
function listProcessTable() {
    try {
        const result = spawnSync('ps', ['-axo', 'pid=,ppid=,command='], { encoding: 'utf8' });
        if (result.status !== 0 || !result.stdout)
            return [];
        const out = [];
        for (const line of result.stdout.split('\n')) {
            const trimmed = line.trim();
            if (!trimmed)
                continue;
            const match = trimmed.match(/^(\d+)\s+(\d+)\s+(.*)$/);
            if (!match)
                continue;
            const pid = Number(match[1]);
            const ppid = Number(match[2]);
            if (!Number.isFinite(pid) || pid <= 0)
                continue;
            out.push({ pid, ppid: Number.isFinite(ppid) ? ppid : 0, command: match[3] });
        }
        return out;
    }
    catch {
        return [];
    }
}
function commandBase(command) {
    const raw = command.trim().split(/\s+/)[0] || '';
    return path.basename(raw.replace(/^["']|["']$/g, ''));
}
const GUI_APP_NAMES = new Set([
    'terminal',
    'iterm2',
    'iterm',
    'kitty',
    'ghostty',
    'alacritty',
    'warp',
    'wezterm',
    'tabby',
    'hyper',
    'code',
    'code-insiders',
    'cursor',
    'windsurf',
    'electron',
    'zed',
]);
function looksLikeCodexCli(command) {
    if (/codex-hud/i.test(command))
        return false;
    // Codex.app GUI binary path — not the CLI owner process.
    if (/\.app\/contents\/macos\/codex/i.test(command))
        return false;
    const base = commandBase(command).toLowerCase();
    if (base === 'codex' || base === 'codex-cli')
        return true;
    if (/(?:^|[\\/])codex(?:-cli)?(?:\s|$)/i.test(command))
        return true;
    return false;
}
function looksLikeGuiApp(command) {
    // Skip renderer/helper executables; keep walking to the main app.
    if (/helper\.app/i.test(command) || /\bhelper \(/i.test(command))
        return false;
    if (/\.app\/contents\/frameworks\//i.test(command))
        return false;
    if (/\.app\/contents\/macos\//i.test(command))
        return true;
    const base = commandBase(command).toLowerCase();
    // Never treat the codex CLI as the host GUI app.
    if (base === 'codex' || base === 'codex-cli')
        return false;
    return GUI_APP_NAMES.has(base);
}
/**
 * Resolve the Codex process + host GUI app for float focus binding.
 * Walks from startPid (usually process.ppid) up the parent chain.
 */
export function resolveOwnerBinding(startPid = process.ppid, env = process.env) {
    const envOwner = Number(env.CODEX_HUD_OWNER_PID || '');
    const envApp = Number(env.CODEX_HUD_OWNER_APP_PID || '');
    const table = listProcessTable();
    const byPid = new Map(table.map((r) => [r.pid, r]));
    const walk = (seed) => {
        let pid = seed > 0 ? seed : process.ppid;
        let ownerPid = pid;
        let ownerAppPid;
        const seen = new Set();
        for (let i = 0; i < 24; i++) {
            if (!pid || pid <= 1 || seen.has(pid))
                break;
            seen.add(pid);
            const row = byPid.get(pid);
            if (!row)
                break;
            if (looksLikeCodexCli(row.command))
                ownerPid = pid;
            if (looksLikeGuiApp(row.command)) {
                ownerAppPid = pid;
                break;
            }
            pid = row.ppid;
        }
        return { ownerPid: ownerPid > 0 ? ownerPid : seed, ownerAppPid };
    };
    if (Number.isFinite(envOwner) && envOwner > 0) {
        if (Number.isFinite(envApp) && envApp > 0) {
            return { ownerPid: envOwner, ownerAppPid: envApp };
        }
        const walked = walk(envOwner);
        return { ownerPid: envOwner, ownerAppPid: walked.ownerAppPid };
    }
    return walk(startPid);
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
    if (/(?:^|\/)float-hud-macos(?:\s|$)/.test(command))
        return true;
    if (/(?:^|\s)(?:python3?|python)\s+.*float-hud\.py(?:\s|$)/.test(command))
        return true;
    return false;
}
function isFloatWorkerProcess(command, sessionId) {
    if (!/(?:^|\/)node(?:\s+).*index\.js\s+float\s+--worker(?:\s|$)/.test(command))
        return false;
    if (!sessionId)
        return true;
    return command.includes(`--session ${sessionId}`) || command.includes(`--session=${sessionId}`);
}
function listTrackedSessions(env) {
    const root = path.join(runtimeRoot(env), 'sessions');
    const out = [];
    try {
        if (!fs.existsSync(root))
            return out;
        for (const name of fs.readdirSync(root)) {
            const pidFile = path.join(root, name, 'float.pid');
            if (fs.existsSync(pidFile))
                out.push(name);
        }
    }
    catch {
        // ignore
    }
    return out;
}
function stopInstance(env, sessionId) {
    const file = pidPath(env, sessionId);
    const state = readPidState(env, sessionId);
    const self = process.pid;
    if (state.worker && state.worker !== self)
        killPid(state.worker, 'SIGTERM');
    if (state.ui && state.ui !== self)
        killPid(state.ui, 'SIGTERM');
    sleepSync(80);
    if (state.worker && state.worker !== self)
        killPid(state.worker, 'SIGKILL');
    if (state.ui && state.ui !== self)
        killPid(state.ui, 'SIGKILL');
    // Only sweep orphans when stopping everything / legacy single instance.
    if (!sessionId) {
        const seen = new Set();
        for (const proc of listProcessCommands()) {
            if (proc.pid === self || seen.has(proc.pid))
                continue;
            if (!isFloatUiProcess(proc.command) && !isFloatWorkerProcess(proc.command))
                continue;
            seen.add(proc.pid);
            killPid(proc.pid, 'SIGTERM');
        }
        sleepSync(60);
        for (const pid of seen)
            killPid(pid, 'SIGKILL');
    }
    else {
        // Session-scoped: kill workers/UI bound to this session id only.
        const html = htmlPath(env, sessionId);
        for (const proc of listProcessCommands()) {
            if (proc.pid === self)
                continue;
            const hitWorker = isFloatWorkerProcess(proc.command, sessionId);
            const hitUi = isFloatUiProcess(proc.command) &&
                (proc.command.includes(html) || proc.command.includes(sanitizeSessionId(sessionId)));
            if (!hitWorker && !hitUi)
                continue;
            killPid(proc.pid, 'SIGTERM');
            sleepSync(40);
            killPid(proc.pid, 'SIGKILL');
        }
    }
    try {
        if (fs.existsSync(file))
            fs.unlinkSync(file);
    }
    catch {
        // ignore
    }
    try {
        fs.unlinkSync(metaPath(env, sessionId));
    }
    catch {
        // ignore
    }
    if (sessionId) {
        try {
            const focus = focusSessionPath(env);
            if (fs.existsSync(focus)) {
                const raw = fs.readFileSync(focus, 'utf8');
                const focused = raw.split(/\r?\n/)[0]?.trim();
                if (focused === sessionId)
                    fs.unlinkSync(focus);
            }
        }
        catch {
            // ignore
        }
    }
}
/** @deprecated use stopFloatHud — kept for tests */
export function stopExisting(env = process.env, opts = {}) {
    if (opts.session) {
        stopInstance(env, opts.session);
        return;
    }
    stopInstance(env, undefined);
    for (const sid of listTrackedSessions(env)) {
        stopInstance(env, sid);
    }
}
function entryScriptPath() {
    return fileURLToPath(new URL('./index.js', import.meta.url));
}
export function isFloatRunningForSession(env = process.env, sessionId) {
    const state = readPidState(env, sessionId);
    return isAlive(state.worker) || isAlive(state.ui);
}
/**
 * Launch floating HUD.
 * Default: detach to background (no Terminal window needed after start).
 * Pass session for 1:1 Codex pairing.
 */
function configFollowFocus(env, config) {
    if (config?.float?.followFocus !== undefined)
        return config.float.followFocus !== false;
    try {
        const live = config ?? loadConfig(env);
        return live.float?.followFocus !== false;
    }
    catch {
        return true;
    }
}
export async function floatHud(options = {}) {
    const env = options.env ?? process.env;
    if (isHudDisabled(env)) {
        process.stderr.write('codex-hud is disabled via CODEX_HUD_DISABLE\n');
        return;
    }
    const sessionId = options.session?.trim() || undefined;
    // Parent launcher: spawn detached worker and exit.
    if (!options.worker && !options.foreground) {
        // One float per session: reuse healthy worker instead of stacking windows.
        if (sessionId && isFloatRunningForSession(env, sessionId)) {
            // Switching back to an existing Codex window should still surface this float.
            claimFocusSession(env, sessionId);
            const prev = readFloatMeta(env, sessionId);
            if (prev) {
                writeFloatMeta(env, { ...prev, lastActiveAt: Date.now() }, sessionId);
            }
            process.stdout.write(`codex-hud float already running for session ${sessionId}
`);
            return;
        }
        // No session => replace legacy single float.
        if (!sessionId)
            stopInstance(env, undefined);
        const binding = resolveOwnerBinding(options.ownerPid ?? process.ppid, env);
        const ownerPid = options.ownerPid ?? binding.ownerPid;
        const ownerAppPid = options.ownerAppPid ?? binding.ownerAppPid;
        const followFocus = options.followFocus ?? configFollowFocus(env, options.config);
        const args = [
            entryScriptPath(),
            'float',
            '--worker',
            ...(options.cwd ? ['--cwd', options.cwd] : []),
            ...(sessionId ? ['--session', sessionId] : []),
            ...(options.intervalMs ? ['--interval-ms', String(options.intervalMs)] : []),
            ...(options.width ? ['--width', String(options.width)] : []),
            ...(options.noGit ? ['--no-git'] : []),
            ...(ownerPid ? ['--owner-pid', String(ownerPid)] : []),
            ...(ownerAppPid ? ['--owner-app-pid', String(ownerAppPid)] : []),
            ...(followFocus === false ? ['--follow-focus', '0'] : ['--follow-focus', '1']),
        ];
        const child = spawn(process.execPath, args, {
            detached: true,
            stdio: 'ignore',
            env,
        });
        child.unref();
        // New Codex window/session claims focus so its float wins over older ones.
        if (sessionId)
            claimFocusSession(env, sessionId);
        process.stdout.write(`codex-hud floating window started` +
            (sessionId ? ` for session ${sessionId}` : '') +
            ` (pid ${child.pid ?? '?'})\n` +
            `Close with × / Esc / ⌘W, or: node ${entryScriptPath()} float --stop` +
            (sessionId ? ` --session ${sessionId}` : '') +
            `\n`);
        return;
    }
    // Worker / foreground path
    stopInstance(env, sessionId);
    writePidState(env, { worker: process.pid, session: sessionId, cwd: options.cwd }, sessionId);
    const config = options.config ?? loadConfig(env);
    const intervalMs = options.intervalMs ?? config.refreshMs ?? 300;
    const frameFile = htmlPath(env, sessionId);
    fs.writeFileSync(frameFile, renderFloatHtml(await collectHudState({ ...options, config, env })), 'utf8');
    const binding = resolveOwnerBinding(options.ownerPid ?? process.ppid, env);
    const ownerPid = options.ownerPid ?? binding.ownerPid;
    const ownerAppPid = options.ownerAppPid ?? binding.ownerAppPid;
    const followFocus = options.followFocus ?? configFollowFocus(env, config);
    const startedAt = Date.now();
    const cwdAbs = options.cwd ? path.resolve(options.cwd) : process.cwd();
    const writeMeta = (lastEventAt, activeAt = Date.now()) => {
        const prev = readFloatMeta(env, sessionId);
        const lastActiveAt = Math.max(prev?.lastActiveAt ?? 0, activeAt, startedAt);
        writeFloatMeta(env, {
            session: sessionId,
            cwd: cwdAbs,
            ownerPid,
            ownerAppPid,
            project: projectKey(cwdAbs),
            startedAt: prev?.startedAt ?? startedAt,
            lastActiveAt,
            lastEventAt,
        }, sessionId);
    };
    // Claim focus immediately so a newly opened Codex project wins over older floats.
    writeMeta(undefined, startedAt);
    claimFocusSession(env, sessionId, startedAt);
    let child;
    if (process.platform === 'darwin') {
        const bin = ensureMacBinary(env);
        const slot = String(slotForSession(sessionId));
        const uiArgs = [
            frameFile,
            slot,
            ...(ownerPid ? ['--owner-pid', String(ownerPid)] : []),
            ...(ownerAppPid ? ['--owner-app-pid', String(ownerAppPid)] : []),
            ...(sessionId ? ['--session', sessionId] : []),
            ...(cwdAbs ? ['--cwd', cwdAbs] : []),
            '--runtime-dir',
            path.join(runtimeRoot(env), 'sessions'),
            '--follow-focus',
            followFocus === false ? '0' : '1',
        ];
        child = spawn(bin, uiArgs, {
            detached: false,
            stdio: 'ignore',
            env,
        });
    }
    else {
        const textFile = frameFile.replace(/\.html$/, '.txt');
        const py = path.join(packageRoot(), 'scripts', 'float-hud.py');
        child = spawn(process.platform === 'win32' ? 'python' : 'python3', [py, textFile], {
            stdio: 'ignore',
            env: { ...env, CODEX_HUD_FLOAT_POLL_MS: String(intervalMs) },
        });
    }
    writePidState(env, {
        worker: process.pid,
        ui: child.pid,
        session: sessionId,
        cwd: options.cwd,
        ownerPid,
        ownerAppPid,
    }, sessionId);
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
            fs.unlinkSync(pidPath(env, sessionId));
        }
        catch {
            // ignore
        }
        try {
            fs.unlinkSync(metaPath(env, sessionId));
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
    let ownerMisses = 0;
    let lastSeenEventMs = 0;
    const tick = async () => {
        if (closed)
            return;
        // Close float when the Codex session process is gone (SessionEnd may not fire).
        const sessionAlive = isCodexSessionAlive(sessionId, ownerPid);
        if (!sessionAlive) {
            ownerMisses += 1;
            if (ownerMisses >= 2) {
                cleanup();
                process.exit(0);
                return;
            }
        }
        else {
            ownerMisses = 0;
        }
        try {
            const live = loadConfig(env);
            const state = await collectHudState({
                cwd: options.cwd,
                session: options.session,
                config: live,
                env,
                noGit: options.noGit,
            });
            const eventAt = state.snapshot.lastEventAt;
            const eventMs = activityTimestamp(eventAt);
            const prevMeta = readFloatMeta(env, sessionId);
            // New activity in this Codex session => this project becomes the visible float.
            if (eventMs > lastSeenEventMs) {
                lastSeenEventMs = eventMs;
                const at = Date.now();
                writeMeta(eventAt, at);
                claimFocusSession(env, sessionId, at);
            }
            else {
                writeMeta(eventAt, prevMeta?.lastActiveAt ?? startedAt);
            }
            fs.writeFileSync(frameFile, renderFloatHtml(state), 'utf8');
            if (process.platform !== 'darwin') {
                const textFile = frameFile.replace(/\.html$/, '.txt');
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
export async function stopFloatHud(env = process.env, opts = {}) {
    if (opts.session) {
        stopInstance(env, opts.session);
        return;
    }
    // Default: stop all (legacy root + every session instance)
    stopInstance(env, undefined);
    for (const sid of listTrackedSessions(env)) {
        stopInstance(env, sid);
    }
}
//# sourceMappingURL=float.js.map