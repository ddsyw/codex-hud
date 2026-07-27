import { paint } from './colors.js';
import { projectLabel } from './format.js';
/**
 * claude-hud style identity:
 *   [gpt-5.5 high]  codex-hub  git:(main*)
 */
export function renderIdentityLine(snapshot, git, config, color) {
    const parts = [];
    const d = config.display;
    const sep = paint(' │ ', 'dim', color);
    const left = [];
    const right = [];
    if (d.showProvider && snapshot.provider) {
        left.push(paint(snapshot.provider, 'dim', color));
    }
    if (d.showModel) {
        const model = snapshot.model ?? 'codex';
        const effort = d.showEffort && snapshot.reasoningEffort ? ` ${snapshot.reasoningEffort}` : '';
        left.push(paint(`[${model}${effort}]`, 'brightBlue', color));
    }
    if (d.showVersion && snapshot.cliVersion) {
        left.push(paint(`v${snapshot.cliVersion}`, 'dim', color));
    }
    if (d.showProject) {
        const project = projectLabel(snapshot.cwd, config.pathLevels);
        if (project)
            right.push(paint(project, 'cyan', color));
    }
    if (config.gitStatus.enabled && git) {
        const dirty = config.gitStatus.showDirty && git.dirty ? '*' : '';
        const conflicts = git.conflicts ? '!' : '';
        let ab = '';
        if (config.gitStatus.showAheadBehind) {
            if (git.ahead)
                ab += ` ↑${git.ahead}`;
            if (git.behind)
                ab += ` ↓${git.behind}`;
        }
        const prefix = git.vcs === 'jj' ? 'jj:(' : 'git:(';
        right.push(paint(`${prefix}${git.branch}${dirty}${conflicts})${ab}`, 'magenta', color));
    }
    if (left.length)
        parts.push(left.join(' '));
    if (right.length)
        parts.push(right.join('  '));
    if (!parts.length)
        return null;
    return parts.join(sep);
}
//# sourceMappingURL=identity-line.js.map