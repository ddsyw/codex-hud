import * as fs from 'node:fs';
import * as path from 'node:path';
import { getSessionsDir } from '../paths.js';
function listRolloutFiles(sessionsDir) {
    if (!fs.existsSync(sessionsDir))
        return [];
    const results = [];
    const walk = (dir) => {
        let entries;
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const entry of entries) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory())
                walk(full);
            else if (entry.isFile() && entry.name.startsWith('rollout-') && entry.name.endsWith('.jsonl')) {
                results.push(full);
            }
        }
    };
    walk(sessionsDir);
    return results;
}
function readSessionMeta(filePath) {
    try {
        // session_meta is typically the first JSONL record and can exceed 16KB because
        // it embeds base instructions. Read until the first newline with a hard cap.
        const fd = fs.openSync(filePath, 'r');
        try {
            const chunks = [];
            const chunkSize = 64 * 1024;
            let offset = 0;
            let line = null;
            const maxBytes = 1024 * 1024;
            while (offset < maxBytes) {
                const buf = Buffer.alloc(chunkSize);
                const bytes = fs.readSync(fd, buf, 0, chunkSize, offset);
                if (bytes <= 0)
                    break;
                chunks.push(buf.subarray(0, bytes));
                offset += bytes;
                const soFar = Buffer.concat(chunks).toString('utf8');
                const nl = soFar.indexOf('\n');
                if (nl >= 0) {
                    line = soFar.slice(0, nl);
                    break;
                }
                if (bytes < chunkSize) {
                    line = soFar;
                    break;
                }
            }
            if (!line)
                return {};
            try {
                const event = JSON.parse(line);
                if (event.type === 'session_meta') {
                    return {
                        sessionId: event.payload?.session_id ?? event.payload?.id,
                        cwd: event.payload?.cwd,
                    };
                }
            }
            catch {
                return {};
            }
        }
        finally {
            fs.closeSync(fd);
        }
    }
    catch {
        // ignore
    }
    return {};
}
function normalizePath(p) {
    return path.resolve(p);
}
function pathMatchScore(sessionCwd, targetCwd) {
    if (!sessionCwd)
        return 0;
    const a = normalizePath(sessionCwd);
    const b = normalizePath(targetCwd);
    if (a === b)
        return 3;
    // Tolerate /tmp vs /private/tmp style differences without realpath dependency.
    const stripPrivate = (p) => p.replace(/^\/private\//, '/');
    if (stripPrivate(a) === stripPrivate(b))
        return 3;
    if (b.startsWith(a + path.sep) || a.startsWith(b + path.sep))
        return 2;
    if (stripPrivate(b).startsWith(stripPrivate(a) + path.sep) || stripPrivate(a).startsWith(stripPrivate(b) + path.sep)) {
        return 2;
    }
    return 0;
}
export function discoverSessions(options) {
    const env = options.env ?? process.env;
    const sessionsDir = options.codexHome
        ? path.join(options.codexHome, 'sessions')
        : getSessionsDir(env);
    const files = listRolloutFiles(sessionsDir);
    const found = [];
    for (const filePath of files) {
        let mtimeMs = 0;
        try {
            mtimeMs = fs.statSync(filePath).mtimeMs;
        }
        catch {
            continue;
        }
        const meta = readSessionMeta(filePath);
        found.push({
            path: filePath,
            sessionId: meta.sessionId,
            cwd: meta.cwd,
            mtimeMs,
        });
    }
    found.sort((a, b) => b.mtimeMs - a.mtimeMs);
    return found;
}
export function resolveSession(options) {
    const env = options.env ?? process.env;
    const now = options.now ?? Date.now();
    const freshnessMs = options.freshnessMs ?? 2 * 60 * 60 * 1000;
    const targetCwd = options.cwd ? normalizePath(options.cwd) : normalizePath(process.cwd());
    if (options.session) {
        const raw = options.session;
        if (fs.existsSync(raw) && fs.statSync(raw).isFile()) {
            const meta = readSessionMeta(raw);
            return {
                path: path.resolve(raw),
                sessionId: meta.sessionId,
                cwd: meta.cwd,
                mtimeMs: fs.statSync(raw).mtimeMs,
            };
        }
        const all = discoverSessions({ codexHome: options.codexHome, env, now, freshnessMs });
        const byId = all.find((s) => s.sessionId === raw || s.path.includes(raw));
        return byId ?? null;
    }
    const all = discoverSessions({ codexHome: options.codexHome, env, now, freshnessMs });
    if (all.length === 0)
        return null;
    const fresh = all.filter((s) => now - s.mtimeMs <= freshnessMs);
    const pool = fresh.length > 0 ? fresh : all;
    let bestMatch = null;
    let bestMatchScore = -1;
    for (const session of pool) {
        const score = pathMatchScore(session.cwd, targetCwd);
        if (bestMatch === null ||
            score > bestMatchScore ||
            (score === bestMatchScore && session.mtimeMs > bestMatch.mtimeMs)) {
            bestMatch = session;
            bestMatchScore = score;
        }
    }
    if (bestMatch && bestMatchScore > 0)
        return bestMatch;
    if (fresh.length > 0)
        return fresh[0] ?? null;
    return all[0] ?? null;
}
//# sourceMappingURL=discover.js.map