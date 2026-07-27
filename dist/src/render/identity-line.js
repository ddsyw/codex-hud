import { paint } from './colors.js';
import { projectLabel } from './format.js';
export function renderIdentityLine(snapshot, git, config, color) {
    const parts = [];
    const d = config.display;
    if (d.showProvider && snapshot.provider) {
        parts.push(paint(snapshot.provider, 'dim', color));
    }
    if (d.showModel) {
        const model = snapshot.model ?? 'codex';
        const effort = d.showEffort && snapshot.reasoningEffort ? ` ${snapshot.reasoningEffort}` : '';
        parts.push(paint(`${model}${effort}`, 'brightBlue', color));
    }
    if (d.showProject) {
        const project = projectLabel(snapshot.cwd, config.pathLevels);
        if (project)
            parts.push(paint(project, 'cyan', color));
    }
    if (config.gitStatus.enabled && git) {
        let gitText = `${git.vcs === 'jj' ? 'jj:' : ''}${git.branch}`;
        if (config.gitStatus.showDirty && git.dirty)
            gitText += '*';
        if (git.conflicts)
            gitText += '!';
        if (config.gitStatus.showAheadBehind) {
            if (git.ahead)
                gitText += ` ↑${git.ahead}`;
            if (git.behind)
                gitText += ` ↓${git.behind}`;
        }
        parts.push(paint(gitText, 'magenta', color));
    }
    if (d.showVersion && snapshot.cliVersion) {
        parts.push(paint(`v${snapshot.cliVersion}`, 'dim', color));
    }
    if (parts.length === 0)
        return null;
    return parts.join('  ');
}
//# sourceMappingURL=identity-line.js.map