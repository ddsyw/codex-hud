import { resolveVcsStatus } from './git.js';
import { loadConfig } from './config.js';
import { getMemoryUsageMb } from './memory.js';
import { renderHud } from './render/index.js';
import { shouldUseColor } from './render/colors.js';
import { resolveSession } from './session/discover.js';
import { RolloutTailer, emptySnapshot, parseRolloutFile } from './session/parse-rollout.js';
function effectiveWidth(config, fallback) {
    if (config.forceMaxWidth && config.maxWidth)
        return config.maxWidth;
    if (fallback > 0)
        return fallback;
    return config.maxWidth ?? 100;
}
export async function buildFrame(options = {}) {
    const env = options.env ?? process.env;
    const config = options.config ?? loadConfig(env);
    const color = options.color ??
        shouldUseColor({
            env,
            isTTY: Boolean(process.stdout.isTTY),
        });
    const width = effectiveWidth(config, options.width ?? process.stdout.columns ?? 0);
    const discovered = resolveSession({
        cwd: options.cwd,
        session: options.session,
        env,
    });
    let snapshot = emptySnapshot();
    if (discovered) {
        try {
            snapshot = parseRolloutFile(discovered.path);
            snapshot.rolloutPath = discovered.path;
            snapshot.sessionId = snapshot.sessionId ?? discovered.sessionId;
            snapshot.cwd = snapshot.cwd ?? discovered.cwd ?? options.cwd;
        }
        catch {
            snapshot = emptySnapshot({
                rolloutPath: discovered.path,
                sessionId: discovered.sessionId,
                cwd: discovered.cwd ?? options.cwd,
            });
        }
    }
    else if (options.cwd) {
        snapshot.cwd = options.cwd;
    }
    const gitCwd = snapshot.cwd ?? options.cwd ?? process.cwd();
    const git = options.noGit || !config.gitStatus.enabled
        ? null
        : await resolveVcsStatus(gitCwd, {
            gitEnabled: true,
            jjEnabled: config.jjStatus.enabled,
            showDirty: config.gitStatus.showDirty,
            showAheadBehind: config.gitStatus.showAheadBehind,
            showConflicts: config.jjStatus.showConflicts,
        });
    return renderHud({
        snapshot,
        git,
        config,
        color,
        width,
        memoryMb: config.display.showMemory ? getMemoryUsageMb() : null,
    });
}
export async function watchHud(options = {}) {
    const env = options.env ?? process.env;
    if (isHudDisabled(env))
        return;
    const config = options.config ?? loadConfig(env);
    const intervalMs = options.intervalMs ?? config.refreshMs;
    let tailer = null;
    let currentPath;
    let lastFrame = '';
    const tick = async () => {
        if (isHudDisabled(env)) {
            if (lastFrame !== '') {
                process.stdout.write('\u001b[2J\u001b[H');
                lastFrame = '';
            }
            return;
        }
        const discovered = resolveSession({
            cwd: options.cwd,
            session: options.session,
            env,
        });
        if (!discovered) {
            const frame = await buildFrame({ ...options, config });
            if (frame !== lastFrame) {
                process.stdout.write(`\u001b[2J\u001b[H${frame}\n`);
                lastFrame = frame;
            }
            return;
        }
        if (discovered.path !== currentPath) {
            currentPath = discovered.path;
            tailer = new RolloutTailer(discovered.path);
            try {
                tailer.loadFull();
            }
            catch {
                tailer = new RolloutTailer(discovered.path);
            }
        }
        const snapshot = tailer ? tailer.refresh() : emptySnapshot();
        if (!snapshot.cwd && discovered.cwd)
            snapshot.cwd = discovered.cwd;
        if (!snapshot.sessionId && discovered.sessionId)
            snapshot.sessionId = discovered.sessionId;
        const color = options.color ??
            shouldUseColor({
                env,
                isTTY: Boolean(process.stdout.isTTY),
            });
        const width = effectiveWidth(config, options.width ?? process.stdout.columns ?? 0);
        const gitCwd = snapshot.cwd ?? options.cwd ?? process.cwd();
        const git = options.noGit || !config.gitStatus.enabled
            ? null
            : await resolveVcsStatus(gitCwd, {
                gitEnabled: true,
                jjEnabled: config.jjStatus.enabled,
                showDirty: config.gitStatus.showDirty,
                showAheadBehind: config.gitStatus.showAheadBehind,
                showConflicts: config.jjStatus.showConflicts,
            });
        const frame = renderHud({
            snapshot,
            git,
            config,
            color,
            width,
            memoryMb: config.display.showMemory ? getMemoryUsageMb() : null,
        });
        if (frame !== lastFrame) {
            process.stdout.write(`\u001b[2J\u001b[H${frame}\n`);
            lastFrame = frame;
        }
    };
    await tick();
    setInterval(() => {
        void tick();
    }, intervalMs);
}
export function isHudDisabled(env = process.env) {
    const value = env.CODEX_HUD_DISABLE?.trim().toLowerCase();
    if (value === undefined || value === '')
        return false;
    return value !== '0' && value !== 'false' && value !== 'off' && value !== 'no';
}
//# sourceMappingURL=watch.js.map