import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
async function runGit(cwd, args, timeoutMs = 1500) {
    try {
        const { stdout } = await execFileAsync('git', args, {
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
export async function getGitStatus(cwd, options = {}) {
    const showDirty = options.showDirty ?? true;
    const showAheadBehind = options.showAheadBehind ?? false;
    const branchOut = await runGit(cwd, ['rev-parse', '--abbrev-ref', 'HEAD']);
    if (!branchOut)
        return null;
    const branch = branchOut.trim();
    if (!branch || branch === 'HEAD') {
        const short = await runGit(cwd, ['rev-parse', '--short', 'HEAD']);
        if (!short)
            return null;
        return { branch: short.trim(), dirty: false };
    }
    let dirty = false;
    if (showDirty) {
        const status = await runGit(cwd, ['status', '--porcelain']);
        dirty = Boolean(status && status.trim().length > 0);
    }
    let ahead;
    let behind;
    if (showAheadBehind) {
        const ab = await runGit(cwd, ['rev-list', '--left-right', '--count', '@{upstream}...HEAD']);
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
    return { branch, dirty, ahead, behind };
}
//# sourceMappingURL=git.js.map