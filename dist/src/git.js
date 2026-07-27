import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
async function run(bin, cwd, args, timeoutMs = 1500) {
    try {
        const { stdout } = await execFileAsync(bin, args, {
            cwd,
            timeout: timeoutMs,
            windowsHide: true,
            maxBuffer: 1024 * 1024,
        });
        return stdout.toString();
    }
    catch {
        return null;
    }
}
export function isJjRepo(cwd) {
    let dir = path.resolve(cwd);
    for (let i = 0; i < 12; i++) {
        if (fs.existsSync(path.join(dir, '.jj')))
            return true;
        const parent = path.dirname(dir);
        if (parent === dir)
            break;
        dir = parent;
    }
    return false;
}
export async function getJjStatus(cwd, options = {}) {
    const showDirty = options.showDirty ?? true;
    const showConflicts = options.showConflicts ?? true;
    const branchOut = await run('jj', cwd, ['log', '-r', '@', '-T', 'bookmarks.join(" ") ++ "\n"', '--no-graph']);
    if (branchOut === null)
        return null;
    let branch = branchOut.trim().split(/\s+/)[0] || '@';
    if (!branch || branch === '()') {
        const change = await run('jj', cwd, ['log', '-r', '@', '-T', 'change_id.short() ++ "\n"', '--no-graph']);
        branch = change?.trim() || '@';
    }
    let dirty = false;
    if (showDirty) {
        const diff = await run('jj', cwd, ['diff', '--summary']);
        dirty = Boolean(diff && diff.trim());
    }
    let conflicts = false;
    if (showConflicts) {
        const conf = await run('jj', cwd, ['resolve', '--list']);
        conflicts = Boolean(conf && conf.trim());
    }
    return { branch, dirty, conflicts, vcs: 'jj' };
}
export async function getGitStatus(cwd, options = {}) {
    const showDirty = options.showDirty ?? true;
    const showAheadBehind = options.showAheadBehind ?? false;
    const branchOut = await run('git', cwd, ['rev-parse', '--abbrev-ref', 'HEAD']);
    if (!branchOut)
        return null;
    const branch = branchOut.trim();
    if (!branch || branch === 'HEAD') {
        const short = await run('git', cwd, ['rev-parse', '--short', 'HEAD']);
        if (!short)
            return null;
        return { branch: short.trim(), dirty: false, vcs: 'git' };
    }
    let dirty = false;
    if (showDirty) {
        const status = await run('git', cwd, ['status', '--porcelain']);
        dirty = Boolean(status && status.trim().length > 0);
    }
    let ahead;
    let behind;
    if (showAheadBehind) {
        const ab = await run('git', cwd, ['rev-list', '--left-right', '--count', '@{upstream}...HEAD']);
        if (ab) {
            const parts = ab.trim().split(/\s+/);
            if (parts.length >= 2) {
                behind = Number.parseInt(parts[0] ?? '', 10);
                ahead = Number.parseInt(parts[1] ?? '', 10);
                if (!Number.isFinite(ahead))
                    ahead = undefined;
                if (!Number.isFinite(behind))
                    behind = undefined;
            }
        }
    }
    return { branch, dirty, ahead, behind, vcs: 'git' };
}
export async function resolveVcsStatus(cwd, options = {}) {
    if (options.jjEnabled && isJjRepo(cwd)) {
        const jj = await getJjStatus(cwd, {
            showDirty: options.showDirty,
            showConflicts: options.showConflicts,
        });
        if (jj)
            return jj;
    }
    if (options.gitEnabled === false)
        return null;
    return getGitStatus(cwd, {
        showDirty: options.showDirty,
        showAheadBehind: options.showAheadBehind,
    });
}
//# sourceMappingURL=git.js.map