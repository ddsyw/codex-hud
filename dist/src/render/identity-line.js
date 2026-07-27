import { paint } from './colors.js';
import { projectLabel } from './format.js';
export function renderIdentityLine(snapshot, git, config, color) {
    const parts = [];
    const d = config.display;
    if (d.showModel) {
        const model = snapshot.model ?? 'codex';
        const effort = snapshot.reasoningEffort ? ` ${snapshot.reasoningEffort}` : '';
        parts.push(paint(`${model}${effort}`, 'brightBlue', color));
    }
    if (d.showProject) {
        const project = projectLabel(snapshot.cwd, config.pathLevels);
        if (project)
            parts.push(paint(project, 'cyan', color));
    }
    if (d.showGit && git) {
        let gitText = git.branch;
        if (d.showDirty && git.dirty)
            gitText += '*';
        if (d.showAheadBehind) {
            if (git.ahead)
                gitText += ` ↑${git.ahead}`;
            if (git.behind)
                gitText += ` ↓${git.behind}`;
        }
        parts.push(paint(gitText, 'magenta', color));
    }
    if (parts.length === 0)
        return null;
    return parts.join('  ');
}
//# sourceMappingURL=identity-line.js.map