import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { renderFloatHtml } from './float-html.js';
import { collectHudState } from './hud-state.js';
import { getPluginDir } from './paths.js';
import { isHudDisabled } from './watch.js';
import type { HudConfig } from './types.js';

export interface FloatOptions {
  cwd?: string;
  session?: string;
  intervalMs?: number;
  config?: HudConfig;
  env?: NodeJS.ProcessEnv;
  width?: number;
  noGit?: boolean;
  /** Internal background worker (feeds HTML + hosts window). */
  worker?: boolean;
  /** Keep attached to current terminal (debug). */
  foreground?: boolean;
}

export interface StopFloatOptions {
  session?: string;
  /** Stop every tracked float (default when no session). */
  all?: boolean;
}

interface FloatPidState {
  worker?: number;
  ui?: number;
  session?: string;
  cwd?: string;
}

function packageRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '..', '..');
}

function runtimeRoot(env: NodeJS.ProcessEnv): string {
  const dir = path.join(getPluginDir(env), 'runtime');
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

function sanitizeSessionId(sessionId: string): string {
  return sessionId.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 96) || 'session';
}

/** Per-session runtime dir; legacy single-float lives at runtime root. */
function instanceDir(env: NodeJS.ProcessEnv, sessionId?: string): string {
  if (!sessionId) return runtimeRoot(env);
  const dir = path.join(runtimeRoot(env), 'sessions', sanitizeSessionId(sessionId));
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

function pidPath(env: NodeJS.ProcessEnv, sessionId?: string): string {
  return path.join(instanceDir(env, sessionId), 'float.pid');
}

function htmlPath(env: NodeJS.ProcessEnv, sessionId?: string): string {
  return path.join(instanceDir(env, sessionId), 'float.html');
}

function slotForSession(sessionId?: string): number {
  if (!sessionId) return 0;
  let hash = 0;
  for (let i = 0; i < sessionId.length; i++) {
    hash = (hash * 33 + sessionId.charCodeAt(i)) >>> 0;
  }
  return hash % 5;
}

export function resolveFloatScript(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.CODEX_HUD_FLOAT_SCRIPT?.trim();
  if (override && fs.existsSync(override)) return override;
  const candidates = [
    path.join(packageRoot(), 'scripts', 'float-hud.py'),
    path.join(packageRoot(), 'scripts', 'float-hud-macos.swift'),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('float UI script not found');
}

function resolveSwiftSource(env: NodeJS.ProcessEnv): string | null {
  const override = env.CODEX_HUD_FLOAT_SWIFT?.trim();
  if (override && fs.existsSync(override)) return override;
  const p = path.join(packageRoot(), 'scripts', 'float-hud-macos.swift');
  return fs.existsSync(p) ? p : null;
}

function ensureMacBinary(env: NodeJS.ProcessEnv): string {
  const src = resolveSwiftSource(env);
  if (!src) throw new Error('float-hud-macos.swift missing');
  const out = path.join(runtimeRoot(env), 'float-hud-macos');
  let needsBuild = !fs.existsSync(out);
  if (!needsBuild) {
    const s = fs.statSync(src).mtimeMs;
    const o = fs.statSync(out).mtimeMs;
    needsBuild = s > o;
  }
  if (needsBuild) {
    const result = spawnSync(
      'swiftc',
      ['-O', '-o', out, src, '-framework', 'AppKit', '-framework', 'WebKit'],
      { encoding: 'utf8' },
    );
    if (result.status !== 0) {
      throw new Error(
        `Failed to build macOS float window:\n${result.stderr || result.stdout || 'swiftc error'}`,
      );
    }
    try {
      fs.chmodSync(out, 0o755);
    } catch {
      // ignore
    }
  }
  return out;
}

function parsePidState(raw: string): FloatPidState {
  const text = raw.trim();
  if (!text) return {};
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text) as FloatPidState;
      return {
        worker: Number.isFinite(Number(parsed.worker)) ? Number(parsed.worker) : undefined,
        ui: Number.isFinite(Number(parsed.ui)) ? Number(parsed.ui) : undefined,
        session: typeof parsed.session === 'string' ? parsed.session : undefined,
        cwd: typeof parsed.cwd === 'string' ? parsed.cwd : undefined,
      };
    } catch {
      return {};
    }
  }
  const pid = Number(text.split(/\s+/)[0]);
  return Number.isFinite(pid) && pid > 0 ? { worker: pid } : {};
}

function readPidState(env: NodeJS.ProcessEnv, sessionId?: string): FloatPidState {
  const file = pidPath(env, sessionId);
  try {
    if (!fs.existsSync(file)) return {};
    return parsePidState(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

function writePidState(env: NodeJS.ProcessEnv, state: FloatPidState, sessionId?: string): void {
  fs.writeFileSync(pidPath(env, sessionId), `${JSON.stringify(state)}\n`, {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function killPid(pid: number | undefined, signal: NodeJS.Signals | number = 'SIGTERM'): void {
  if (!pid || !Number.isFinite(pid) || pid <= 0) return;
  try {
    process.kill(pid, signal);
  } catch {
    // already gone or not permitted
  }
}

function isAlive(pid: number | undefined): boolean {
  if (!pid || !Number.isFinite(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function sleepSync(ms: number): void {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // short busy-wait; stop path only
  }
}

function listProcessCommands(): Array<{ pid: number; command: string }> {
  try {
    const result = spawnSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8' });
    if (result.status !== 0 || !result.stdout) return [];
    const out: Array<{ pid: number; command: string }> = [];
    for (const line of result.stdout.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const match = trimmed.match(/^(\d+)\s+(.*)$/);
      if (!match) continue;
      const pid = Number(match[1]);
      if (!Number.isFinite(pid) || pid <= 0) continue;
      out.push({ pid, command: match[2] });
    }
    return out;
  } catch {
    return [];
  }
}

function isFloatUiProcess(command: string): boolean {
  if (/(?:^|\/)float-hud-macos(?:\s|$)/.test(command)) return true;
  if (/(?:^|\s)(?:python3?|python)\s+.*float-hud\.py(?:\s|$)/.test(command)) return true;
  return false;
}

function isFloatWorkerProcess(command: string, sessionId?: string): boolean {
  if (!/(?:^|\/)node(?:\s+).*index\.js\s+float\s+--worker(?:\s|$)/.test(command)) return false;
  if (!sessionId) return true;
  return command.includes(`--session ${sessionId}`) || command.includes(`--session=${sessionId}`);
}

function listTrackedSessions(env: NodeJS.ProcessEnv): string[] {
  const root = path.join(runtimeRoot(env), 'sessions');
  const out: string[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const name of fs.readdirSync(root)) {
      const pidFile = path.join(root, name, 'float.pid');
      if (fs.existsSync(pidFile)) out.push(name);
    }
  } catch {
    // ignore
  }
  return out;
}

function stopInstance(env: NodeJS.ProcessEnv, sessionId?: string): void {
  const file = pidPath(env, sessionId);
  const state = readPidState(env, sessionId);
  const self = process.pid;

  if (state.worker && state.worker !== self) killPid(state.worker, 'SIGTERM');
  if (state.ui && state.ui !== self) killPid(state.ui, 'SIGTERM');
  sleepSync(80);
  if (state.worker && state.worker !== self) killPid(state.worker, 'SIGKILL');
  if (state.ui && state.ui !== self) killPid(state.ui, 'SIGKILL');

  // Only sweep orphans when stopping everything / legacy single instance.
  if (!sessionId) {
    const seen = new Set<number>();
    for (const proc of listProcessCommands()) {
      if (proc.pid === self || seen.has(proc.pid)) continue;
      if (!isFloatUiProcess(proc.command) && !isFloatWorkerProcess(proc.command)) continue;
      seen.add(proc.pid);
      killPid(proc.pid, 'SIGTERM');
    }
    sleepSync(60);
    for (const pid of seen) killPid(pid, 'SIGKILL');
  } else {
    // Session-scoped: kill workers/UI bound to this session id only.
    const html = htmlPath(env, sessionId);
    for (const proc of listProcessCommands()) {
      if (proc.pid === self) continue;
      const hitWorker = isFloatWorkerProcess(proc.command, sessionId);
      const hitUi =
        isFloatUiProcess(proc.command) &&
        (proc.command.includes(html) || proc.command.includes(sanitizeSessionId(sessionId)));
      if (!hitWorker && !hitUi) continue;
      killPid(proc.pid, 'SIGTERM');
      sleepSync(40);
      killPid(proc.pid, 'SIGKILL');
    }
  }

  try {
    if (fs.existsSync(file)) fs.unlinkSync(file);
  } catch {
    // ignore
  }
}

/** @deprecated use stopFloatHud — kept for tests */
export function stopExisting(
  env: NodeJS.ProcessEnv = process.env,
  opts: { includeWorkers?: boolean; session?: string } = {},
): void {
  if (opts.session) {
    stopInstance(env, opts.session);
    return;
  }
  stopInstance(env, undefined);
  for (const sid of listTrackedSessions(env)) {
    stopInstance(env, sid);
  }
}

function entryScriptPath(): string {
  return fileURLToPath(new URL('./index.js', import.meta.url));
}

export function isFloatRunningForSession(
  env: NodeJS.ProcessEnv = process.env,
  sessionId?: string,
): boolean {
  const state = readPidState(env, sessionId);
  return isAlive(state.worker) || isAlive(state.ui);
}

/**
 * Launch floating HUD.
 * Default: detach to background (no Terminal window needed after start).
 * Pass session for 1:1 Codex pairing.
 */
export async function floatHud(options: FloatOptions = {}): Promise<void> {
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
      process.stdout.write(`codex-hud float already running for session ${sessionId}\n`);
      return;
    }
    // No session => replace legacy single float.
    if (!sessionId) stopInstance(env, undefined);

    const args = [
      entryScriptPath(),
      'float',
      '--worker',
      ...(options.cwd ? ['--cwd', options.cwd] : []),
      ...(sessionId ? ['--session', sessionId] : []),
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
    process.stdout.write(
      `codex-hud floating window started` +
        (sessionId ? ` for session ${sessionId}` : '') +
        ` (pid ${child.pid ?? '?'})\n` +
        `Close with × / Esc / ⌘W, or: node ${entryScriptPath()} float --stop` +
        (sessionId ? ` --session ${sessionId}` : '') +
        `\n`,
    );
    return;
  }

  // Worker / foreground path
  stopInstance(env, sessionId);
  writePidState(env, { worker: process.pid, session: sessionId, cwd: options.cwd }, sessionId);

  const config = options.config ?? loadConfig(env);
  const intervalMs = options.intervalMs ?? config.refreshMs ?? 300;
  const frameFile = htmlPath(env, sessionId);
  fs.writeFileSync(
    frameFile,
    renderFloatHtml(await collectHudState({ ...options, config, env })),
    'utf8',
  );

  let child: ChildProcess;
  if (process.platform === 'darwin') {
    const bin = ensureMacBinary(env);
    const slot = String(slotForSession(sessionId));
    child = spawn(bin, [frameFile, slot], {
      detached: false,
      stdio: 'ignore',
      env,
    });
  } else {
    const textFile = frameFile.replace(/\.html$/, '.txt');
    const py = path.join(packageRoot(), 'scripts', 'float-hud.py');
    child = spawn(process.platform === 'win32' ? 'python' : 'python3', [py, textFile], {
      stdio: 'ignore',
      env: { ...env, CODEX_HUD_FLOAT_POLL_MS: String(intervalMs) },
    });
  }

  writePidState(
    env,
    { worker: process.pid, ui: child.pid, session: sessionId, cwd: options.cwd },
    sessionId,
  );

  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    try {
      if (child.pid && !child.killed) child.kill('SIGTERM');
    } catch {
      // ignore
    }
    sleepSync(50);
    try {
      if (child.pid) child.kill('SIGKILL');
    } catch {
      // ignore
    }
    try {
      fs.unlinkSync(pidPath(env, sessionId));
    } catch {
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
    if (closed) return;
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
        const plain = renderFloatHtml(state)
          .replace(/<style[\s\S]*?<\/style>/gi, '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        fs.writeFileSync(textFile, plain + '\n', 'utf8');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      fs.writeFileSync(
        frameFile,
        `<html><body style="font-family:sans-serif;background:#111;color:#f88;padding:16px">codex-hud error<br/>${message}</body></html>`,
        'utf8',
      );
    }
  };

  await tick();
  const timer = setInterval(() => {
    void tick();
  }, intervalMs);

  await new Promise<void>((resolve) => {
    child.on('exit', () => {
      clearInterval(timer);
      cleanup();
      resolve();
    });
  });
}

export async function stopFloatHud(
  env: NodeJS.ProcessEnv = process.env,
  opts: StopFloatOptions = {},
): Promise<void> {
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
